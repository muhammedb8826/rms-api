import { Inject, Injectable, NotFoundException, forwardRef } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { OrderItemStatus, OrderStatus, PrepStation } from '../../common/enums';
import { OrdersService } from '../orders/orders.service';
import { OrderItem } from '../orders/order-item.entity';
import { Order } from '../orders/order.entity';
import { KdsGateway } from './kds.gateway';

@Injectable()
export class KdsService {
  constructor(
    @InjectRepository(Order)
    private readonly ordersRepo: Repository<Order>,
    @InjectRepository(OrderItem)
    private readonly itemsRepo: Repository<OrderItem>,
    private readonly kdsGateway: KdsGateway,
    @Inject(forwardRef(() => OrdersService))
    private readonly ordersService: OrdersService,
  ) {}

  async getTickets(station?: PrepStation) {
    const orders = await this.ordersRepo.find({
      where: {
        status: In([
          OrderStatus.PREPARING,
          OrderStatus.READY,
          OrderStatus.CONFIRMED,
        ]),
      },
      relations: ['items', 'table'],
      order: { sentToKitchenAt: 'ASC', createdAt: 'ASC' },
    });

    const tickets = orders
      .map((order) => {
        const items = order.items.filter((item) => {
          if (item.status === OrderItemStatus.VOIDED) return false;
          if (item.status === OrderItemStatus.SERVED) return false;
          if (station && item.prepStation !== station) return false;
          return true;
        });
        if (!items.length) return null;

        const startedAt = order.sentToKitchenAt ?? order.createdAt;
        const elapsedSeconds = Math.floor(
          (Date.now() - new Date(startedAt).getTime()) / 1000,
        );

        return {
          orderId: order.id,
          orderNumber: order.orderNumber,
          type: order.type,
          table: order.table
            ? { id: order.table.id, name: order.table.name }
            : null,
          sentToKitchenAt: order.sentToKitchenAt,
          elapsedSeconds,
          items: items.map((item) => ({
            id: item.id,
            name: item.name,
            quantity: item.quantity,
            notes: item.notes,
            prepStation: item.prepStation,
            status: item.status,
            startedAt: item.startedAt,
            readyAt: item.readyAt,
          })),
        };
      })
      .filter(Boolean);

    return tickets;
  }

  async updateItemStatus(itemId: string, status: OrderItemStatus) {
    const item = await this.itemsRepo.findOne({
      where: { id: itemId },
      relations: ['order'],
    });
    if (!item) {
      throw new NotFoundException('Order item not found');
    }

    item.status = status;
    if (status === OrderItemStatus.PREPARING && !item.startedAt) {
      item.startedAt = new Date();
    }
    if (status === OrderItemStatus.READY) {
      item.readyAt = new Date();
    }
    await this.itemsRepo.save(item);

    const order = await this.ordersRepo.findOne({
      where: { id: item.orderId },
      relations: ['items'],
    });
    if (order) {
      const active = order.items.filter(
        (i) => i.status !== OrderItemStatus.VOIDED,
      );
      const allServed = active.every(
        (i) => i.status === OrderItemStatus.SERVED,
      );
      const allReady = active.every((i) =>
        [OrderItemStatus.READY, OrderItemStatus.SERVED].includes(i.status),
      );

      if (allServed) {
        await this.ordersService.updateStatus(order.id, {
          status: OrderStatus.SERVED,
        });
      } else if (allReady && order.status !== OrderStatus.READY) {
        order.status = OrderStatus.READY;
        await this.ordersRepo.save(order);
      }
    }

    await this.notifyKitchenUpdate();
    return item;
  }

  /** Push the current ticket board to all KDS clients. */
  async notifyKitchenUpdate(station?: PrepStation) {
    const tickets = await this.getTickets(station);
    this.kdsGateway.broadcastTickets(tickets);
    return tickets;
  }
}
