import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CashSessionStatus, PaymentStatus } from '../../common/enums';
import { PaymentMethodsService } from '../payments/payment-methods.service';
import { Payment } from '../payments/payment.entity';
import { CloseCashSessionDto, OpenCashSessionDto } from './dto/cash.dto';
import { CashSession } from './cash-session.entity';

@Injectable()
export class CashService {
  constructor(
    @InjectRepository(CashSession)
    private readonly sessionsRepo: Repository<CashSession>,
    @InjectRepository(Payment)
    private readonly paymentsRepo: Repository<Payment>,
    @Inject(forwardRef(() => PaymentMethodsService))
    private readonly paymentMethodsService: PaymentMethodsService,
  ) {}

  async getCurrent() {
    return this.sessionsRepo.findOne({
      where: { status: CashSessionStatus.OPEN },
      relations: ['openedBy'],
      order: { openedAt: 'DESC' },
    });
  }

  async open(dto: OpenCashSessionDto, userId: string) {
    const current = await this.getCurrent();
    if (current) {
      throw new BadRequestException('A cash session is already open');
    }

    return this.sessionsRepo.save(
      this.sessionsRepo.create({
        status: CashSessionStatus.OPEN,
        openedById: userId,
        openingFloat: dto.openingFloat,
        notes: dto.notes ?? null,
        openedAt: new Date(),
      }),
    );
  }

  async close(dto: CloseCashSessionDto, userId: string) {
    const session = await this.getCurrent();
    if (!session) {
      throw new BadRequestException('No open cash session');
    }

    const cashCodes = await this.paymentMethodsService.cashAffectingCodes();
    const methods = cashCodes.length ? cashCodes : ['cash'];

    const cashPayments = await this.paymentsRepo
      .createQueryBuilder('payment')
      .where('payment.method IN (:...methods)', { methods })
      .andWhere('payment.status = :status', { status: PaymentStatus.COMPLETED })
      .andWhere('payment.createdAt >= :openedAt', {
        openedAt: session.openedAt,
      })
      .getMany();

    const cashIn = cashPayments.reduce(
      (sum, p) => sum + Number(p.amount) + Number(p.tipAmount || 0),
      0,
    );
    const expectedCash = Number(
      (Number(session.openingFloat) + cashIn).toFixed(2),
    );
    const closingCash = Number(dto.closingCash);
    const variance = Number((closingCash - expectedCash).toFixed(2));

    session.status = CashSessionStatus.CLOSED;
    session.closedById = userId;
    session.closingCash = closingCash;
    session.expectedCash = expectedCash;
    session.variance = variance;
    session.closedAt = new Date();
    if (dto.notes) {
      session.notes = dto.notes;
    }

    return this.sessionsRepo.save(session);
  }

  async requireOpenSession() {
    const session = await this.getCurrent();
    if (!session) {
      throw new BadRequestException('Open a cash session before taking cash');
    }
    return session;
  }

  async findOne(id: string) {
    const session = await this.sessionsRepo.findOne({
      where: { id },
      relations: ['openedBy', 'closedBy'],
    });
    if (!session) {
      throw new NotFoundException('Cash session not found');
    }
    return session;
  }

  list() {
    return this.sessionsRepo.find({
      relations: ['openedBy', 'closedBy'],
      order: { openedAt: 'DESC' },
      take: 50,
    });
  }
}
