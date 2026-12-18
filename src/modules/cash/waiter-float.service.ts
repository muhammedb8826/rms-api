import { RestaurantSettings } from '../settings/restaurant-settings.entity';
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

export type WaiterFloatView = WaiterFloatSession & {
  unusedAdvance: number;
  expectedReturn: number;
};

@Injectable()
export class WaiterFloatService {
  constructor(
    @InjectRepository(WaiterFloatSession)
    private readonly floatsRepo: Repository<WaiterFloatSession>,
  ) {}

  toView(session: WaiterFloatSession): WaiterFloatView {
    const unusedAdvance = Number(
      (Number(session.openingFloat) - Number(session.settledToHouse)).toFixed(
        2,
      ),
    );
    const expectedReturn = Number(
      (
        unusedAdvance +
        Number(session.customerCollected) -
        Number(session.customerRemitted)
      ).toFixed(2),
    );
    return Object.assign(session, { unusedAdvance, expectedReturn });
  }

  getOpenForWaiter(waiterId: string) {
    return this.floatsRepo.findOne({
      where: { waiterId, status: CashSessionStatus.OPEN },
      relations: ['waiter', 'openedBy'],
      order: { openedAt: 'DESC' },
    });
  }

  async listOpen() {
    const rows = await this.floatsRepo.find({
      where: { status: CashSessionStatus.OPEN },
      relations: ['waiter', 'openedBy'],
      order: { openedAt: 'DESC' },
    });
    return rows.map((r) => this.toView(r));
  }

  async list(limit = 50) {
    const rows = await this.floatsRepo.find({
      relations: ['waiter', 'openedBy', 'closedBy'],
      order: { openedAt: 'DESC' },
      take: limit,
    });
    return rows.map((r) => this.toView(r));
  }

  async open(dto: OpenWaiterFloatDto, openedById: string) {
    const config = await this.floatsRepo.manager.findOne(RestaurantSettings, {
      where: {},
      order: { createdAt: 'ASC' },
    });
    const max = config?.preferences.advance?.['Maximum advance (ETB)'];
    if (max !== undefined && dto.openingFloat > Number(max))
      throw new BadRequestException(
        'Opening amount exceeds the configured maximum advance',
      );
    const existing = await this.getOpenForWaiter(dto.waiterId);
    if (existing) {
      throw new BadRequestException('This waiter already has an open float');
    }

    const saved = await this.floatsRepo.save(
      this.floatsRepo.create({
        status: CashSessionStatus.OPEN,
        waiterId: dto.waiterId,
        openedById,
        openingFloat: dto.openingFloat,
        settledToHouse: 0,
        customerCollected: 0,
        customerRemitted: 0,
        notes: dto.notes ?? null,
        openedAt: new Date(),
      }),
    );
    return this.toView((await this.findOne(saved.id)) as WaiterFloatSession);
  }

  async close(waiterId: string, dto: CloseWaiterFloatDto, closedById: string) {
    const session = await this.getOpenForWaiter(waiterId);
    if (!session) {
      throw new BadRequestException('No open float for this waiter');
    }

    const unusedAdvance = Number(
      (Number(session.openingFloat) - Number(session.settledToHouse)).toFixed(
        2,
      ),
    );
    const expectedCash = Number(
      (
        unusedAdvance +
        Number(session.customerCollected) -
        Number(session.customerRemitted)
      ).toFixed(2),
    );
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

    return this.toView(await this.floatsRepo.save(session));
  }

  async requireOpenFloat(waiterId: string) {
    const session = await this.getOpenForWaiter(waiterId);
    if (!session) {
      throw new BadRequestException(
        'Issue a waiter advance for this order’s waiter before continuing (Settings → Order flow → Waiter advances).',
      );
    }
    return session;
  }

  unusedAdvance(session: WaiterFloatSession) {
    return Number(
      (Number(session.openingFloat) - Number(session.settledToHouse)).toFixed(
        2,
      ),
    );
  }

  async recordSettlement(waiterId: string, amount: number) {
    const session = await this.requireOpenFloat(waiterId);
    const unused = this.unusedAdvance(session);
    if (Number(amount) > unused + 0.001) {
      throw new BadRequestException(
        `Insufficient advance balance (${unused}) for settlement of ${amount}`,
      );
    }
    session.settledToHouse = Number(
      (Number(session.settledToHouse) + Number(amount)).toFixed(2),
    );
    return this.floatsRepo.save(session);
  }

  async recordCustomerCollection(waiterId: string, amount: number) {
    const session = await this.getOpenForWaiter(waiterId);
    if (!session) {
      return null;
    }
    session.customerCollected = Number(
      (Number(session.customerCollected) + Number(amount)).toFixed(2),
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
    return this.toView(session);
  }
}
