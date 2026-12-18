import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  OrderInventoryStatus,
  OrderItemStatus,
  OrderPaymentStatus,
  OrderStatus,
  OrderType,
  PaymentStatus,
  TableStatus,
} from '../../common/enums';
import { MenuItem } from '../menu/menu-item.entity';
import { WaiterFloatService } from '../cash/waiter-float.service';
import { TablesService } from '../tables/tables.service';
import { InventoryService } from '../inventory/inventory.service';
import { KdsService } from '../kds/kds.service';
import { SettingsService } from '../settings/settings.service';
import {
  normalizeSortOrder,
  paginateRepository,
} from '../../common/utils/pagination.util';
import { hasPermission } from '../../common/utils/permission-check.util';
import {
  AddOrderItemDto,
  ApplyDiscountDto,
  CreateOrderDto,
  UpdateOrderStatusDto,
} from './dto/order.dto';
import { OrderQueryDto } from './dto/order-query.dto';
import { OrderItem } from './order-item.entity';
import { Order } from './order.entity';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private readonly ordersRepo: Repository<Order>,
    @InjectRepository(OrderItem)
    private readonly orderItemsRepo: Repository<OrderItem>,
    @InjectRepository(MenuItem)
    private readonly menuItemsRepo: Repository<MenuItem>,
    private readonly tablesService: TablesService,
    private readonly inventoryService: InventoryService,
    private readonly settingsService: SettingsService,
    @Inject(forwardRef(() => WaiterFloatService))
    private readonly waiterFloatService: WaiterFloatService,
    @Inject(forwardRef(() => KdsService))
    private readonly kdsService: KdsService,
  ) {}

  async create(dto: CreateOrderDto, serverId?: string) {
    const channels = (await this.settingsService.get()).preferences.branch;
    const channel = dto.type === OrderType.DINE_IN ? 'dine-in' : dto.type;
    if (channels?.['Enable ' + channel] === false)
      throw new BadRequestException('Order channel is disabled');
    if (dto.type === OrderType.DINE_IN && !dto.tableId) {
      throw new BadRequestException('Dine-in orders require a table');
    }

    const menuItems = await this.menuItemsRepo.findBy({
      id: In(dto.items.map((i) => i.menuItemId)),
    });
    const menuMap = new Map(menuItems.map((m) => [m.id, m]));

    for (const line of dto.items) {
      const menuItem = menuMap.get(line.menuItemId);
      if (!menuItem || !menuItem.isAvailable) {
        throw new BadRequestException(
          `Menu item unavailable: ${line.menuItemId}`,
        );
      }
    }

    const orderItems = dto.items.map((line) => {
      const menuItem = menuMap.get(line.menuItemId)!;
      const quantity = line.quantity;
      const unitPrice = Number(menuItem.price);
      return this.orderItemsRepo.create({
        menuItemId: menuItem.id,
        name: menuItem.name,
        quantity,
        unitPrice,
        lineTotal: unitPrice * quantity,
        prepStation: menuItem.prepStation,
        status: OrderItemStatus.QUEUED,
        notes: line.notes ?? null,
      });
    });

    const subtotal = orderItems.reduce(
      (sum, item) => sum + Number(item.lineTotal),
      0,
    );
    const discountPercent = dto.discountPercent ?? 0;
    const discountAmount =
      dto.discountAmount ?? (subtotal * discountPercent) / 100;
    const totals = await this.computeTotals(subtotal, discountAmount);

    const order = this.ordersRepo.create({
      orderNumber: this.generateOrderNumber(),
      type: dto.type,
      status: OrderStatus.PENDING,
      paymentStatus: OrderPaymentStatus.UNPAID,
      inventoryStatus: OrderInventoryStatus.PENDING,
      tableId: dto.tableId ?? null,
      serverId: serverId ?? null,
      customerId: dto.customerId ?? null,
      customerName: dto.customerName ?? null,
      customerPhone: dto.customerPhone ?? null,
      deliveryAddress: dto.deliveryAddress ?? null,
      notes: dto.notes ?? null,
      subtotal,
      discountPercent,
      discountAmount,
      taxAmount: totals.taxAmount,
      serviceChargeAmount: totals.serviceChargeAmount,
      total: totals.total,
      items: orderItems,
    });

    const saved = await this.ordersRepo.save(order);

    if (dto.tableId && dto.type === OrderType.DINE_IN) {
      await this.tablesService.setStatus(dto.tableId, TableStatus.OCCUPIED);
    }

    return this.findOne(saved.id);
  }

  findAll(query: OrderQueryDto = {}) {
    const sortBy =
      query.sortBy === 'total' || query.sortBy === 'orderNumber'
        ? query.sortBy
        : 'createdAt';
    return paginateRepository(this.ordersRepo, query, {
      where: query.status ? { status: query.status } : undefined,
      relations: ['items', 'table', 'payments', 'server'],
      order: { [sortBy]: normalizeSortOrder(query.sortOrder) },
    });
  }

  async findOne(id: string) {
    const order = await this.ordersRepo.findOne({
      where: { id },
      relations: ['items', 'table', 'payments', 'server', 'customer'],
    });
    if (!order) {
      throw new NotFoundException('Order not found');
    }
    return order;
  }

  async sendToKitchen(id: string) {
    const order = await this.findOne(id);
    if (![OrderStatus.PENDING, OrderStatus.CONFIRMED].includes(order.status)) {
      throw new BadRequestException('Order already sent or closed');
    }

    if (await this.settingsService.isWaiterFloatFlow()) {
      const released =
        !!order.advanceSettledAt ||
        order.paymentStatus === OrderPaymentStatus.PAID;
      if (!released) {
        throw new BadRequestException(
          'In waiter-float mode, cashier must settle from the waiter advance before kitchen',
        );
      }
    }

    order.status = OrderStatus.PREPARING;
    order.sentToKitchenAt = new Date();
    await this.ordersRepo.save(order);
    await this.kdsService.notifyKitchenUpdate();
    return this.findOne(id);
  }

  /**
   * Waiter-float: draw order total from the waiter's opening advance and
   * release kitchen. Guest paymentStatus stays unpaid.
   */
  async settleAdvance(id: string) {
    if (!(await this.settingsService.isWaiterFloatFlow())) {
      throw new BadRequestException(
        'Advance settlement is only available in waiter-float mode',
      );
    }

    const order = await this.findOne(id);
    if ([OrderStatus.COMPLETED, OrderStatus.CANCELLED].includes(order.status)) {
      throw new BadRequestException('Order is already closed');
    }
    if (order.advanceSettledAt) {
      throw new BadRequestException('Order advance already settled');
    }
    if (!order.serverId) {
      throw new BadRequestException('Order has no assigned waiter');
    }

    const paidSoFar = (order.payments || [])
      .filter((p) => p.status === PaymentStatus.COMPLETED)
      .reduce((sum, p) => sum + Number(p.amount), 0);
    const amount = Number((Number(order.total) - paidSoFar).toFixed(2));
    if (amount <= 0) {
      throw new BadRequestException('Nothing left to settle from advance');
    }

    await this.waiterFloatService.recordSettlement(order.serverId, amount);

    order.advanceSettledAt = new Date();
    order.advanceSettlementAmount = amount;
    await this.ordersRepo.save(order);

    if ([OrderStatus.PENDING, OrderStatus.CONFIRMED].includes(order.status)) {
      return this.sendToKitchen(id);
    }
    return this.findOne(id);
  }

  async updateStatus(id: string, dto: UpdateOrderStatusDto) {
    const order = await this.findOne(id);
    let nextStatus = dto.status;

    // Waiter-float: serving a paid ticket closes the house side of the order.
    if (
      nextStatus === OrderStatus.SERVED &&
      (await this.settingsService.isWaiterFloatFlow()) &&
      order.paymentStatus === OrderPaymentStatus.PAID
    ) {
      nextStatus = OrderStatus.COMPLETED;
    }

    order.status = nextStatus;

    if (nextStatus === OrderStatus.COMPLETED) {
      order.completedAt = new Date();
      if (order.inventoryStatus !== OrderInventoryStatus.CONSUMED) {
        await this.inventoryService.deductForOrder(order);
        order.inventoryStatus = OrderInventoryStatus.CONSUMED;
      }
      if (order.tableId) {
        await this.tablesService.setStatus(order.tableId, TableStatus.DIRTY);
      }
    }

    if (nextStatus === OrderStatus.CANCELLED && order.tableId) {
      await this.tablesService.setStatus(order.tableId, TableStatus.AVAILABLE);
      if (order.inventoryStatus === OrderInventoryStatus.PENDING) {
        order.inventoryStatus = OrderInventoryStatus.RELEASED;
      }
    }

    await this.ordersRepo.save(order);
    return this.findOne(id);
  }

  async applyDiscount(id: string, dto: ApplyDiscountDto) {
    const order = await this.findOne(id);
    if ([OrderStatus.COMPLETED, OrderStatus.CANCELLED].includes(order.status)) {
      throw new BadRequestException('Cannot discount a closed order');
    }
    if (order.paymentStatus === OrderPaymentStatus.PAID) {
      throw new BadRequestException('Cannot discount a paid order');
    }

    order.discountPercent = dto.discountPercent ?? order.discountPercent;
    order.discountAmount =
      dto.discountAmount ??
      (Number(order.subtotal) * Number(order.discountPercent)) / 100;

    const totals = await this.computeTotals(
      Number(order.subtotal),
      Number(order.discountAmount),
    );
    order.taxAmount = totals.taxAmount;
    order.serviceChargeAmount = totals.serviceChargeAmount;
    order.total = totals.total;

    await this.ordersRepo.save(order);
    return this.findOne(id);
  }

  async addItem(orderId: string, dto: AddOrderItemDto) {
    const order = await this.findOne(orderId);
    if ([OrderStatus.COMPLETED, OrderStatus.CANCELLED].includes(order.status)) {
      throw new BadRequestException('Cannot modify a closed order');
    }
    if (
      [OrderPaymentStatus.PAID, OrderPaymentStatus.REFUNDED].includes(
        order.paymentStatus,
      )
    ) {
      throw new BadRequestException('Cannot modify a settled order');
    }

    const menuItem = await this.menuItemsRepo.findOne({
      where: { id: dto.menuItemId },
    });
    if (!menuItem || !menuItem.isAvailable) {
      throw new BadRequestException('Menu item unavailable');
    }

    const unitPrice = Number(menuItem.price);
    const item = this.orderItemsRepo.create({
      orderId,
      menuItemId: menuItem.id,
      name: menuItem.name,
      quantity: dto.quantity,
      unitPrice,
      lineTotal: unitPrice * dto.quantity,
      prepStation: menuItem.prepStation,
      status: OrderItemStatus.QUEUED,
      notes: dto.notes ?? null,
    });
    await this.orderItemsRepo.save(item);

    return this.recalculateTotals(orderId);
  }

  async removeItem(orderId: string, itemId: string) {
    const order = await this.findOne(orderId);
    if ([OrderStatus.COMPLETED, OrderStatus.CANCELLED].includes(order.status)) {
      throw new BadRequestException('Cannot modify a closed order');
    }
    if (
      [OrderPaymentStatus.PAID, OrderPaymentStatus.REFUNDED].includes(
        order.paymentStatus,
      )
    ) {
      throw new BadRequestException('Cannot modify a settled order');
    }

    const item = await this.orderItemsRepo.findOne({
      where: { id: itemId, orderId },
    });
    if (!item) {
      throw new NotFoundException('Order item not found');
    }
    if (item.status !== OrderItemStatus.QUEUED) {
      throw new BadRequestException(
        'Only queued items can be removed; void kitchen items instead',
      );
    }

    const activeCount = order.items.filter(
      (i) => i.status !== OrderItemStatus.VOIDED && i.id !== itemId,
    ).length;
    if (activeCount < 1) {
      throw new BadRequestException('Order must keep at least one item');
    }

    await this.orderItemsRepo.remove(item);
    return this.recalculateTotals(orderId);
  }

  async voidItem(
    orderId: string,
    itemId: string,
    user: {
      role?: string;
      permissions?: string[];
      canVoidOrders?: boolean;
    },
  ) {
    if (!hasPermission(user, 'orders.void')) {
      throw new ForbiddenException('You cannot void order items');
    }

    const item = await this.orderItemsRepo.findOne({
      where: { id: itemId, orderId },
    });
    if (!item) {
      throw new NotFoundException('Order item not found');
    }

    item.status = OrderItemStatus.VOIDED;
    item.lineTotal = 0;
    await this.orderItemsRepo.save(item);

    return this.recalculateTotals(orderId);
  }

  async syncPaymentStatus(orderId: string) {
    const order = await this.findOne(orderId);
    const completedPaid = (order.payments || [])
      .filter((p) => p.status === PaymentStatus.COMPLETED)
      .reduce((sum, p) => sum + Number(p.amount), 0);
    const refunded = (order.payments || []).some(
      (p) => p.status === PaymentStatus.REFUNDED,
    );

    if (refunded && completedPaid <= 0) {
      order.paymentStatus = OrderPaymentStatus.REFUNDED;
    } else if (Number(completedPaid.toFixed(2)) >= Number(order.total)) {
      order.paymentStatus = OrderPaymentStatus.PAID;
    } else if (completedPaid > 0) {
      order.paymentStatus = OrderPaymentStatus.PARTIALLY_PAID;
    } else {
      order.paymentStatus = OrderPaymentStatus.UNPAID;
    }

    await this.ordersRepo.save(order);
    return this.findOne(orderId);
  }

  async markInventoryConsumed(orderId: string) {
    const order = await this.findOne(orderId);
    order.inventoryStatus = OrderInventoryStatus.CONSUMED;
    await this.ordersRepo.save(order);
    return order;
  }

  private async recalculateTotals(orderId: string) {
    const order = await this.findOne(orderId);
    const subtotal = order.items
      .filter((i) => i.status !== OrderItemStatus.VOIDED)
      .reduce((sum, i) => sum + Number(i.lineTotal), 0);
    order.subtotal = subtotal;
    const discountAmount =
      Number(order.discountPercent) > 0
        ? (subtotal * Number(order.discountPercent)) / 100
        : Number(order.discountAmount);
    order.discountAmount = discountAmount;
    const totals = await this.computeTotals(subtotal, discountAmount);
    order.taxAmount = totals.taxAmount;
    order.serviceChargeAmount = totals.serviceChargeAmount;
    order.total = totals.total;
    await this.ordersRepo.save(order);
    return this.findOne(orderId);
  }

  private async computeTotals(subtotal: number, discountAmount: number) {
    const settings = await this.settingsService.get();
    const taxable = Math.max(subtotal - discountAmount, 0);
    const taxRate = Number(settings.taxRatePercent) / 100;
    const serviceRate = Number(settings.serviceChargePercent) / 100;
    const taxAmount = Number((taxable * taxRate).toFixed(2));
    const serviceChargeAmount = Number((taxable * serviceRate).toFixed(2));
    const total = Number(
      (taxable + taxAmount + serviceChargeAmount).toFixed(2),
    );
    return { taxAmount, serviceChargeAmount, total };
  }

  private generateOrderNumber() {
    const stamp = Date.now().toString().slice(-8);
    const rand = Math.floor(Math.random() * 90 + 10);
    return `ORD-${stamp}${rand}`;
  }
}
