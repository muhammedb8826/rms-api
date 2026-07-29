import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  TableStatus,
} from '../../common/enums';
import { OrdersService } from '../orders/orders.service';
import { TablesService } from '../tables/tables.service';
import { ProcessPaymentDto } from './dto/payment.dto';
import { Payment } from './payment.entity';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentsRepo: Repository<Payment>,
    private readonly ordersService: OrdersService,
    private readonly tablesService: TablesService,
  ) {}

  async process(
    dto: ProcessPaymentDto,
    user: { id: string; canAccessCashDrawer: boolean },
  ) {
    const order = await this.ordersService.findOne(dto.orderId);
    if ([OrderStatus.COMPLETED, OrderStatus.CANCELLED].includes(order.status)) {
      throw new BadRequestException('Order is already closed');
    }

    const hasCash = dto.splits.some((s) => s.method === PaymentMethod.CASH);
    if (hasCash && !user.canAccessCashDrawer) {
      throw new ForbiddenException('No cash drawer access');
    }

    const paidSoFar = (order.payments || [])
      .filter((p) => p.status === PaymentStatus.COMPLETED)
      .reduce((sum, p) => sum + Number(p.amount), 0);

    const splitTotal = dto.splits.reduce((sum, s) => sum + Number(s.amount), 0);
    const remaining = Number((Number(order.total) - paidSoFar).toFixed(2));

    if (Number(splitTotal.toFixed(2)) > remaining) {
      throw new BadRequestException(
        `Payment exceeds remaining balance of ${remaining}`,
      );
    }

    const payments: Payment[] = [];
    for (const split of dto.splits) {
      const result = await this.chargeProvider(split);
      const payment = this.paymentsRepo.create({
        orderId: order.id,
        method: split.method,
        amount: split.amount,
        tipAmount: split.tipAmount ?? 0,
        walletProvider: split.walletProvider ?? null,
        cardLast4: split.cardLast4 ?? null,
        processedById: user.id,
        status: result.success ? PaymentStatus.COMPLETED : PaymentStatus.FAILED,
        externalReference: result.reference,
        failureReason: result.failureReason,
      });
      payments.push(await this.paymentsRepo.save(payment));
    }

    const refreshed = await this.ordersService.findOne(order.id);
    const completedPaid = refreshed.payments
      .filter((p) => p.status === PaymentStatus.COMPLETED)
      .reduce((sum, p) => sum + Number(p.amount), 0);

    if (Number(completedPaid.toFixed(2)) >= Number(refreshed.total)) {
      await this.ordersService.updateStatus(order.id, {
        status: OrderStatus.COMPLETED,
      });
      if (refreshed.tableId) {
        await this.tablesService.setStatus(
          refreshed.tableId,
          TableStatus.DIRTY,
        );
      }
    }

    return {
      payments,
      remaining: Number(
        Math.max(Number(order.total) - completedPaid, 0).toFixed(2),
      ),
      order: await this.ordersService.findOne(order.id),
    };
  }

  findByOrder(orderId: string) {
    return this.paymentsRepo.find({
      where: { orderId },
      order: { createdAt: 'ASC' },
    });
  }

  private async chargeProvider(split: {
    method: PaymentMethod;
    amount: number;
    walletProvider?: string;
    cardLast4?: string;
  }) {
    // Simulated terminal / wallet gateway. Replace with real PSP later.
    if (split.method === PaymentMethod.CARD && !split.cardLast4) {
      return {
        success: false,
        reference: null,
        failureReason: 'Card terminal declined: missing card details',
      };
    }

    if (split.method === PaymentMethod.MOBILE_WALLET && !split.walletProvider) {
      return {
        success: false,
        reference: null,
        failureReason: 'Wallet provider required',
      };
    }

    return {
      success: true,
      reference: `${split.method.toUpperCase()}-${Date.now()}`,
      failureReason: null,
    };
  }
}
