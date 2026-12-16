import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { ReservationStatus, TableStatus } from '../../common/enums';
import { paginateRepository } from '../../common/utils/pagination.util';
import { CustomersService } from '../customers/customers.service';
import { TablesService } from '../tables/tables.service';
import { ReservationQueryDto } from './dto/reservation-query.dto';
import { CreateReservationDto } from './dto/reservation.dto';
import { Reservation } from './reservation.entity';

@Injectable()
export class ReservationsService {
  constructor(
    @InjectRepository(Reservation)
    private readonly reservationsRepo: Repository<Reservation>,
    private readonly tablesService: TablesService,
    private readonly customersService: CustomersService,
  ) {}

  async create(dto: CreateReservationDto) {
    if (dto.customerId) {
      await this.customersService.findOne(dto.customerId);
    }
    if (dto.tableId) {
      await this.tablesService.findOne(dto.tableId);
      await this.tablesService.setStatus(dto.tableId, TableStatus.RESERVED);
    }

    return this.reservationsRepo.save(
      this.reservationsRepo.create({
        customerId: dto.customerId ?? null,
        tableId: dto.tableId ?? null,
        guestName: dto.guestName,
        guestPhone: dto.guestPhone ?? null,
        partySize: dto.partySize,
        reservedAt: new Date(dto.reservedAt),
        notes: dto.notes ?? null,
        status: ReservationStatus.BOOKED,
      }),
    );
  }

  findAll(query: ReservationQueryDto = {}) {
    return paginateRepository(this.reservationsRepo, query, {
      where:
        query.from && query.to
          ? {
              reservedAt: Between(new Date(query.from), new Date(query.to)),
            }
          : undefined,
      relations: ['customer', 'table'],
      order: { reservedAt: 'ASC' },
    });
  }

  async findOne(id: string) {
    const reservation = await this.reservationsRepo.findOne({
      where: { id },
      relations: ['customer', 'table'],
    });
    if (!reservation) {
      throw new NotFoundException('Reservation not found');
    }
    return reservation;
  }

  async seat(id: string) {
    const reservation = await this.findOne(id);
    if (reservation.status !== ReservationStatus.BOOKED) {
      throw new BadRequestException('Only booked reservations can be seated');
    }
    reservation.status = ReservationStatus.SEATED;
    if (reservation.tableId) {
      await this.tablesService.setStatus(
        reservation.tableId,
        TableStatus.OCCUPIED,
      );
    }
    return this.reservationsRepo.save(reservation);
  }

  async cancel(id: string) {
    const reservation = await this.findOne(id);
    if (
      ![ReservationStatus.BOOKED, ReservationStatus.SEATED].includes(
        reservation.status,
      )
    ) {
      throw new BadRequestException('Reservation cannot be cancelled');
    }
    const tableId = reservation.tableId;
    reservation.status = ReservationStatus.CANCELLED;
    if (tableId) {
      await this.tablesService.setStatus(tableId, TableStatus.AVAILABLE);
    }
    return this.reservationsRepo.save(reservation);
  }
}
