import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  OrderItemStatus,
  OrderStatus,
  OrderType,
  TableStatus,
} from '../../common/enums';
import { MenuItem } from '../menu/menu-item.entity';
import { TablesService } from '../tables/tables.service';
import { InventoryService } from '../inventory/inventory.service';
import {
  ApplyDiscountDto,
  CreateOrderDto,
  UpdateOrderStatusDto,
} from './dto/order.dto';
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
  ) {}

  async create(dto: CreateOrderDto, serverId?: string) {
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
    const taxable = Math.max(subtotal - discountAmount, 0);
    const taxAmount = Number((taxable * 0.1).toFixed(2));
    const total = Number((taxable + taxAmount).toFixed(2));

    const order = this.ordersRepo.create({
      orderNumber: this.generateOrderNumber(),
      type: dto.type,
      status: OrderStatus.PENDING,
      tableId: dto.tableId ?? null,
      serverId: serverId ?? null,
      customerName: dto.customerName ?? null,
      customerPhone: dto.customerPhone ?? null,
      deliveryAddress: dto.deliveryAddress ?? null,
      notes: dto.notes ?? null,
      subtotal,
      discountPercent,
      discountAmount,
      taxAmount,
      total,
      items: orderItems,
    });

    const saved = await this.ordersRepo.save(order);

    if (dto.tableId && dto.type === OrderType.DINE_IN) {
      await this.tablesService.setStatus(dto.tableId, TableStatus.OCCUPIED);
    }

    return this.findOne(saved.id);
  }

  findAll(status?: OrderStatus) {
    return this.ordersRepo.find({
      where: status ? { status } : {},
      relations: ['items', 'table', 'payments'],
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string) {
    const order = await this.ordersRepo.findOne({
      where: { id },
      relations: ['items', 'table', 'payments', 'server'],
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
    order.status = OrderStatus.PREPARING;
    order.sentToKitchenAt = new Date();
    await this.ordersRepo.save(order);
    return this.findOne(id);
  }

  async updateStatus(id: string, dto: UpdateOrderStatusDto) {
    const order = await this.findOne(id);
    order.status = dto.status;

    if (dto.status === OrderStatus.COMPLETED) {
      order.completedAt = new Date();
      await this.inventoryService.deductForOrder(order);
      if (order.tableId) {
        await this.tablesService.setStatus(order.tableId, TableStatus.DIRTY);
      }
    }

    if (dto.status === OrderStatus.CANCELLED && order.tableId) {
      await this.tablesService.setStatus(order.tableId, TableStatus.AVAILABLE);
    }

    await this.ordersRepo.save(order);
    return this.findOne(id);
  }

  async applyDiscount(id: string, dto: ApplyDiscountDto) {
    const order = await this.findOne(id);
    if ([OrderStatus.COMPLETED, OrderStatus.CANCELLED].includes(order.status)) {
      throw new BadRequestException('Cannot discount a closed order');
    }

    order.discountPercent = dto.discountPercent ?? order.discountPercent;
    order.discountAmount =
      dto.discountAmount ??
      (Number(order.subtotal) * Number(order.discountPercent)) / 100;

    const taxable = Math.max(
      Number(order.subtotal) - Number(order.discountAmount),
      0,
    );
    order.taxAmount = Number((taxable * 0.1).toFixed(2));
    order.total = Number((taxable + Number(order.taxAmount)).toFixed(2));

    await this.ordersRepo.save(order);
    return this.findOne(id);
  }

  async voidItem(
    orderId: string,
    itemId: string,
    user: { canVoidOrders: boolean },
  ) {
    if (!user.canVoidOrders) {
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

    const order = await this.findOne(orderId);
    const subtotal = order.items
      .filter((i) => i.status !== OrderItemStatus.VOIDED)
      .reduce((sum, i) => sum + Number(i.lineTotal), 0);
    order.subtotal = subtotal;
    const discountAmount =
      (subtotal * Number(order.discountPercent)) / 100 ||
      Number(order.discountAmount);
    order.discountAmount = discountAmount;
    const taxable = Math.max(subtotal - discountAmount, 0);
    order.taxAmount = Number((taxable * 0.1).toFixed(2));
    order.total = Number((taxable + Number(order.taxAmount)).toFixed(2));
    await this.ordersRepo.save(order);

    return this.findOne(orderId);
  }

  private generateOrderNumber() {
    const stamp = Date.now().toString().slice(-8);
    const rand = Math.floor(Math.random() * 90 + 10);
    return `ORD-${stamp}${rand}`;
  }
}
