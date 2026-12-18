import { Attendance } from '../staff/attendance.entity';
import { RestaurantSettings } from '../settings/restaurant-settings.entity';
import { IsNull, Not } from 'typeorm';
import { UserRole, OrderFlowMode } from '../../common/enums';
import { ForbiddenException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, Repository } from 'typeorm';
import { OrderStatus, PaymentStatus, PrepStation } from '../../common/enums';
import { hasPermission } from '../../common/utils/permission-check.util';
import { MenuItem } from '../menu/menu-item.entity';
import { OrderItem } from '../orders/order-item.entity';
import { Order } from '../orders/order.entity';
import { Payment } from '../payments/payment.entity';
import { Recipe } from '../recipes/recipe.entity';

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(Order)
    private readonly ordersRepo: Repository<Order>,
    @InjectRepository(OrderItem)
    private readonly orderItemsRepo: Repository<OrderItem>,
    @InjectRepository(Payment)
    private readonly paymentsRepo: Repository<Payment>,
    @InjectRepository(Recipe)
    private readonly recipesRepo: Repository<Recipe>,
    @InjectRepository(MenuItem)
    private readonly menuItemsRepo: Repository<MenuItem>,
  ) {}

  private assertSensitiveAccess(user: {
    role?: string;
    permissions?: string[];
    canViewSensitiveReports?: boolean;
  }) {
    if (!hasPermission(user, 'reports.sensitive')) {
      throw new ForbiddenException('Sensitive reports restricted');
    }
  }

  async overview(user: {
    role?: string;
    permissions?: string[];
    canViewSensitiveReports?: boolean;
  }) {
    this.assertSensitiveAccess(user);
    const manager = this.ordersRepo.manager;
    const settings = await manager.findOne(RestaurantSettings, {
      where: {},
      order: { createdAt: 'ASC' },
    });
    const timezone = String(
      settings?.preferences.localization?.Timezone || 'Africa/Addis_Ababa',
    );
    const cutoff = String(
      settings?.preferences.general?.['Business day cutoff'] || '00:00',
    );
    const format = new Intl.DateTimeFormat('sv-SE', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
    function businessDay(date: Date) {
      const [day, time] = format.format(date).split(' ');
      const d = new Date(day + 'T00:00:00Z');
      if (time < cutoff) d.setUTCDate(d.getUTCDate() - 1);
      return d.toISOString().slice(0, 10);
    }
    const now = new Date();
    const days = Array.from({ length: 7 }, (_, i) =>
      new Date(Date.parse(businessDay(now)) - (6 - i) * 86400000)
        .toISOString()
        .slice(0, 10),
    );
    const [payments, active, attendance, recent] = await Promise.all([
      this.paymentsRepo.find({
        where: {
          createdAt: Between(new Date(+now - 9 * 86400000), now),
          status: PaymentStatus.COMPLETED,
        },
        select: { amount: true, method: true, createdAt: true },
      }),
      this.ordersRepo.find({
        where: {
          status: Not(In([OrderStatus.COMPLETED, OrderStatus.CANCELLED])),
        },
        select: {
          id: true,
          status: true,
          paymentStatus: true,
          advanceSettledAt: true,
        },
      }),
      manager.find(Attendance, {
        where: {
          clockOut: IsNull(),
          employee: { role: UserRole.WAITER, isActive: true },
        },
        select: { employeeId: true },
      }),
      this.ordersRepo.find({
        take: 5,
        order: { createdAt: 'DESC' },
        relations: { server: true, table: true },
        select: {
          id: true,
          orderNumber: true,
          createdAt: true,
          status: true,
          total: true,
          paymentStatus: true,
          server: { name: true },
          table: { name: true },
        },
      }),
    ]);
    const methods = new Map<string, number>();
    const sales = days.map((date) => ({ date, amount: 0 }));
    for (const payment of payments) {
      const day = businessDay(payment.createdAt);
      const bucket = sales.find((s) => s.date === day);
      if (!bucket) continue;
      bucket.amount += Number(payment.amount);
      methods.set(
        payment.method,
        (methods.get(payment.method) ?? 0) + Number(payment.amount),
      );
    }
    return {
      sales,
      methods: Array.from(methods, ([name, amount]) => ({ name, amount })),
      recent,
      active: active.length,
      onDuty: new Set(attendance.map((a) => a.employeeId)).size,
      awaiting:
        settings?.orderFlowMode === OrderFlowMode.WAITER_FLOAT
          ? active.filter(
              (o) =>
                !o.advanceSettledAt &&
                o.paymentStatus !== 'paid' &&
                [OrderStatus.PENDING, OrderStatus.CONFIRMED].includes(o.status),
            ).length
          : 0,
    };
  }

  async dashboard(
    from: string,
    to: string,
    user: {
      role?: string;
      permissions?: string[];
      canViewSensitiveReports?: boolean;
    },
  ) {
    this.assertSensitiveAccess(user);

    const start = new Date(from);
    const end = new Date(to);

    const orders = await this.ordersRepo.find({
      where: {
        createdAt: Between(start, end),
        status: OrderStatus.COMPLETED,
      },
      relations: ['items', 'table'],
    });

    const payments = await this.paymentsRepo.find({
      where: {
        createdAt: Between(start, end),
        status: PaymentStatus.COMPLETED,
      },
    });

    const revenue = payments.reduce((sum, p) => sum + Number(p.amount), 0);
    const orderRevenue = orders.reduce((sum, o) => sum + Number(o.total), 0);

    const itemCounts = new Map<
      string,
      {
        name: string;
        quantity: number;
        revenue: number;
        imageUrl: string | null;
        prepStation: PrepStation | null;
      }
    >();
    for (const order of orders) {
      for (const item of order.items) {
        const existing = itemCounts.get(item.menuItemId) ?? {
          name: item.name,
          quantity: 0,
          revenue: 0,
          imageUrl: null,
          prepStation: item.prepStation ?? null,
        };
        existing.quantity += item.quantity;
        existing.revenue += Number(item.lineTotal);
        if (!existing.prepStation && item.prepStation) {
          existing.prepStation = item.prepStation;
        }
        itemCounts.set(item.menuItemId, existing);
      }
    }

    const menuIds = [...itemCounts.keys()];
    if (menuIds.length > 0) {
      const menuRows = await this.menuItemsRepo.find({
        where: { id: In(menuIds) },
      });
      for (const row of menuRows) {
        const entry = itemCounts.get(row.id);
        if (entry) {
          entry.imageUrl = row.imageUrl;
          entry.prepStation = row.prepStation ?? entry.prepStation;
        }
      }
    }

    const rankedItems = Array.from(itemCounts.values()).sort(
      (a, b) => b.quantity - a.quantity,
    );
    const topItems = rankedItems.slice(0, 10);
    const topFood = rankedItems
      .filter((i) => i.prepStation !== PrepStation.BAR)
      .slice(0, 8);
    const topDrinks = rankedItems
      .filter((i) => i.prepStation === PrepStation.BAR)
      .slice(0, 8);

    const hourBuckets = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}:00`,
      orders: 0,
      revenue: 0,
    }));
    for (const order of orders) {
      const hour = new Date(order.createdAt).getHours();
      hourBuckets[hour].orders += 1;
      hourBuckets[hour].revenue += Number(order.total);
    }

    const tableCounts = new Map<
      string,
      { name: string; orders: number; revenue: number }
    >();
    for (const order of orders) {
      if (!order.tableId) continue;
      const name = order.table?.name ?? 'Table';
      const existing = tableCounts.get(order.tableId) ?? {
        name,
        orders: 0,
        revenue: 0,
      };
      existing.orders += 1;
      existing.revenue += Number(order.total);
      tableCounts.set(order.tableId, existing);
    }
    const topTables = Array.from(tableCounts.values())
      .sort((a, b) => b.orders - a.orders)
      .slice(0, 10);

    const paymentMethodMap = new Map<
      string,
      { method: string; count: number; amount: number }
    >();
    for (const payment of payments) {
      const method = payment.method;
      const existing = paymentMethodMap.get(method) ?? {
        method,
        count: 0,
        amount: 0,
      };
      existing.count += 1;
      existing.amount += Number(payment.amount);
      paymentMethodMap.set(method, existing);
    }
    const paymentMethods = Array.from(paymentMethodMap.values())
      .map((row) => ({
        ...row,
        amount: Number(row.amount.toFixed(2)),
      }))
      .sort((a, b) => b.amount - a.amount);

    const recipes = await this.recipesRepo.find({
      relations: ['menuItem', 'ingredients', 'ingredients.ingredient'],
    });
    let estimatedFoodCost = 0;
    for (const order of orders) {
      for (const item of order.items) {
        const recipe = recipes.find((r) => r.menuItemId === item.menuItemId);
        if (!recipe) continue;
        const unitCost = recipe.ingredients.reduce(
          (sum, ri) =>
            sum + Number(ri.quantity) * Number(ri.ingredient.unitCost),
          0,
        );
        estimatedFoodCost += unitCost * item.quantity;
      }
    }

    const profit = orderRevenue - estimatedFoodCost;
    const profitMargin =
      orderRevenue > 0 ? Number(((profit / orderRevenue) * 100).toFixed(2)) : 0;

    return {
      from,
      to,
      dailyRevenue: Number(revenue.toFixed(2)),
      completedOrders: orders.length,
      averageTicket:
        orders.length > 0
          ? Number((orderRevenue / orders.length).toFixed(2))
          : 0,
      estimatedFoodCost: Number(estimatedFoodCost.toFixed(2)),
      profit: Number(profit.toFixed(2)),
      profitMargin,
      peakHours: [...hourBuckets]
        .sort((a, b) => b.orders - a.orders)
        .slice(0, 5),
      topMenuItems: topItems,
      trends: {
        hourly: hourBuckets,
        topTables,
        paymentMethods,
        topFood,
        topDrinks,
      },
    };
  }
}
