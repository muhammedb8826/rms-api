import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CashSessionStatus } from '../../common/enums';
import {
  CloseWaiterFloatDto,
  OpenWaiterFloatDto,
} from './dto/waiter-float.dto';
import { WaiterFloatSession } from './waiter-float-session.entity';

@Injectable()
export class WaiterFloatService {
  constructor(
    @InjectRepository(WaiterFloatSession)
    private readonly floatsRepo: Repository<WaiterFloatSession>,
  ) {}

  getOpenForWaiter(waiterId: string) {
    return this.floatsRepo.findOne({
      where: { waiterId, status: CashSessionStatus.OPEN },
      relations: ['waiter', 'openedBy'],
      order: { openedAt: 'DESC' },
    });
  }

  listOpen() {
    return this.floatsRepo.find({
      where: { status: CashSessionStatus.OPEN },
      relations: ['waiter', 'openedBy'],
      order: { openedAt: 'DESC' },
    });
  }

  list(limit = 50) {
    return this.floatsRepo.find({
      relations: ['waiter', 'openedBy', 'closedBy'],
      order: { openedAt: 'DESC' },
      take: limit,
    });
  }

  async open(dto: OpenWaiterFloatDto, openedById: string) {
    const existing = await this.getOpenForWaiter(dto.waiterId);
    if (existing) {
      throw new BadRequestException('This waiter already has an open float');
    }

    return this.floatsRepo.save(
      this.floatsRepo.create({
        status: CashSessionStatus.OPEN,
        waiterId: dto.waiterId,
        openedById,
        openingFloat: dto.openingFloat,
        salesPaidToHouse: 0,
        notes: dto.notes ?? null,
        openedAt: new Date(),
      }),
    );
  }

  async close(waiterId: string, dto: CloseWaiterFloatDto, closedById: string) {
    const session = await this.getOpenForWaiter(waiterId);
    if (!session) {
      throw new BadRequestException('No open float for this waiter');
    }

    // Guest collection is offline; waiter should return the opening bank.
    const expectedCash = Number(Number(session.openingFloat).toFixed(2));
    const closingCash = Number(dto.closingCash);
    const variance = Number((closingCash - expectedCash).toFixed(2));

    session.status = CashSessionStatus.CLOSED;
    session.closedById = closedById;
    session.closingCash = closingCash;
    session.expectedCash = expectedCash;
    session.variance = variance;
    session.closedAt = new Date();
    if (dto.notes) {
      session.notes = dto.notes;
    }

    return this.floatsRepo.save(session);
  }

  async requireOpenFloat(waiterId: string) {
    const session = await this.getOpenForWaiter(waiterId);
    if (!session) {
      throw new BadRequestException(
        'Open a waiter float before paying orders for this waiter',
      );
    }
    return session;
  }

  async recordSale(waiterId: string, amount: number) {
    const session = await this.getOpenForWaiter(waiterId);
    if (!session) {
      return null;
    }
    session.salesPaidToHouse = Number(
      (Number(session.salesPaidToHouse) + Number(amount)).toFixed(2),
    );
    return this.floatsRepo.save(session);
  }

  async findOne(id: string) {
    const session = await this.floatsRepo.findOne({
      where: { id },
      relations: ['waiter', 'openedBy', 'closedBy'],
    });
    if (!session) {
      throw new NotFoundException('Waiter float not found');
    }
    return session;
  }
}
