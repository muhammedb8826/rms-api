import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  OrderPaymentStatus,
  OrderStatus,
  PaymentStatus,
  TableStatus,
} from '../../common/enums';
import { hasPermission } from '../../common/utils/permission-check.util';
import { CashService } from '../cash/cash.service';
import { WaiterFloatService } from '../cash/waiter-float.service';
import { OrdersService } from '../orders/orders.service';
import { SettingsService } from '../settings/settings.service';
import { TablesService } from '../tables/tables.service';
import { ProcessPaymentDto, RefundPaymentDto } from './dto/payment.dto';
import { PaymentMethodsService } from './payment-methods.service';
import { Payment } from './payment.entity';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment)
    private readonly paymentsRepo: Repository<Payment>,
    private readonly paymentMethodsService: PaymentMethodsService,
    private readonly ordersService: OrdersService,
    private readonly tablesService: TablesService,
    private readonly cashService: CashService,
    private readonly waiterFloatService: WaiterFloatService,
    private readonly settingsService: SettingsService,
  ) {}

  async process(
    dto: ProcessPaymentDto,
    user: {
      id: string;
      role?: string;
      permissions?: string[];
      canAccessCashDrawer?: boolean;
    },
  ) {
    const order = await this.ordersService.findOne(dto.orderId);
    if ([OrderStatus.COMPLETED, OrderStatus.CANCELLED].includes(order.status)) {
      throw new BadRequestException('Order is already closed');
    }
    if (order.paymentStatus === OrderPaymentStatus.REFUNDED) {
      throw new BadRequestException('Order payments were refunded');
    }

    const waiterFloatMode = await this.settingsService.isWaiterFloatFlow();

    const methodCodes = [...new Set(dto.splits.map((s) => s.method.trim()))];
    const policy = (await this.settingsService.get()).preferences;
    if (
      policy.workflow?.['Allow split bills'] === false &&
      dto.splits.length > 1
    )
      throw new BadRequestException('Split payments are disabled');
    const labels: Record<string, string> = {
      cash: 'Cash payments',
      card: 'Card terminal',
      chapa: 'Chapa hosted payments',
      telebirr: 'Telebirr',
      mpesa: 'M-PESA',
    };
    if (methodCodes.some((code) => policy.payments?.[labels[code]] === false))
      throw new BadRequestException(
        'Payment method disabled by restaurant policy',
      );
    const catalog =
      await this.paymentMethodsService.findActiveByCodes(methodCodes);
    const byCode = new Map(catalog.map((m) => [m.code, m]));
    for (const code of methodCodes) {
      if (!byCode.has(code)) {
        throw new BadRequestException(
          `Payment method "${code}" is not available`,
        );
      }
    }

    const hasCashDrawerSplit = dto.splits.some(
      (s) => byCode.get(s.method.trim())?.affectsCashDrawer,
    );
    if (hasCashDrawerSplit && !hasPermission(user, 'cash.drawer')) {
      throw new ForbiddenException('No cash drawer access');
    }
    if (hasCashDrawerSplit) {
      await this.cashService.requireOpenSession();
    }

    // Guest collection in float mode does not require an open float at pay
    // time if the advance was already settled; still record against float when open.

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
      const method = byCode.get(split.method.trim())!;
      const payment = this.paymentsRepo.create({
        orderId: order.id,
        method: method.code,
        amount: split.amount,
        tipAmount: split.tipAmount ?? 0,
        walletProvider: split.walletProvider ?? null,
        cardLast4: split.cardLast4 ?? null,
        processedById: user.id,
        status: PaymentStatus.COMPLETED,
        externalReference: `${method.code.toUpperCase()}-${Date.now()}`,
        failureReason: null,
      });
      payments.push(await this.paymentsRepo.save(payment));
    }

    const refreshed = await this.ordersService.syncPaymentStatus(order.id);
    const completedPaid = refreshed.payments
      .filter((p) => p.status === PaymentStatus.COMPLETED)
      .reduce((sum, p) => sum + Number(p.amount), 0);

    const justPaid = Number((completedPaid - paidSoFar).toFixed(2));
    const fullyPaid =
      Number(completedPaid.toFixed(2)) >= Number(refreshed.total);

    if (waiterFloatMode) {
      const waiterId = refreshed.serverId ?? user.id;
      if (justPaid > 0) {
        await this.waiterFloatService.recordCustomerCollection(
          waiterId,
          justPaid,
        );
      }
      // Guest payment does not release kitchen — that is settle-advance.
    } else if (fullyPaid) {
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

  async refund(
    paymentId: string,
    dto: RefundPaymentDto,
    user: {
      id: string;
      role?: string;
      permissions?: string[];
      canVoidOrders?: boolean;
    },
  ) {
    if (!hasPermission(user, 'payments.refund')) {
      throw new ForbiddenException('Refunds require void permission');
    }

    const payment = await this.paymentsRepo.findOne({
      where: { id: paymentId },
    });
    if (!payment) {
      throw new NotFoundException('Payment not found');
    }
    if (payment.status !== PaymentStatus.COMPLETED) {
      throw new BadRequestException('Only completed payments can be refunded');
    }

    const refundAmount = dto.amount ?? Number(payment.amount);
    if (refundAmount > Number(payment.amount)) {
      throw new BadRequestException('Refund exceeds payment amount');
    }

    if (refundAmount === Number(payment.amount)) {
      payment.status = PaymentStatus.REFUNDED;
      payment.failureReason = dto.reason ?? 'Full refund';
      await this.paymentsRepo.save(payment);
    } else {
      payment.amount = Number(
        (Number(payment.amount) - refundAmount).toFixed(2),
      );
      await this.paymentsRepo.save(payment);
      await this.paymentsRepo.save(
        this.paymentsRepo.create({
          orderId: payment.orderId,
          method: payment.method,
          amount: refundAmount,
          tipAmount: 0,
          status: PaymentStatus.REFUNDED,
          processedById: user.id,
          externalReference: `REFUND-${Date.now()}`,
          failureReason: dto.reason ?? 'Partial refund',
          cardLast4: payment.cardLast4,
          walletProvider: payment.walletProvider,
        }),
      );
    }

    const order = await this.ordersService.syncPaymentStatus(payment.orderId);
    return { payment, order };
  }

  findByOrder(orderId: string) {
    return this.paymentsRepo.find({
      where: { orderId },
      order: { createdAt: 'ASC' },
    });
  }
}
