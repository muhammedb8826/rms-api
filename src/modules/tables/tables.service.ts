import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TableStatus } from '../../common/enums';
import {
  CreateTableDto,
  UpdateFloorPlanDto,
  UpdateTableStatusDto,
} from './dto/table.dto';
import { RestaurantTable } from './table.entity';

@Injectable()
export class TablesService {
  constructor(
    @InjectRepository(RestaurantTable)
    private readonly tablesRepo: Repository<RestaurantTable>,
  ) {}

  create(dto: CreateTableDto) {
    const table = this.tablesRepo.create(dto);
    return this.tablesRepo.save(table);
  }

  findAll() {
    return this.tablesRepo.find({
      order: { floorSection: 'ASC', name: 'ASC' },
    });
  }

  floorPlan() {
    return this.tablesRepo.find({
      select: [
        'id',
        'name',
        'capacity',
        'status',
        'floorX',
        'floorY',
        'floorWidth',
        'floorHeight',
        'floorSection',
      ],
      order: { floorSection: 'ASC', name: 'ASC' },
    });
  }

  async findOne(id: string) {
    const table = await this.tablesRepo.findOne({ where: { id } });
    if (!table) {
      throw new NotFoundException('Table not found');
    }
    return table;
  }

  async updateStatus(id: string, dto: UpdateTableStatusDto) {
    const table = await this.findOne(id);
    table.status = dto.status;
    return this.tablesRepo.save(table);
  }

  async updateFloorPlan(id: string, dto: UpdateFloorPlanDto) {
    const table = await this.findOne(id);
    Object.assign(table, dto);
    return this.tablesRepo.save(table);
  }

  async setStatus(id: string, status: TableStatus) {
    const table = await this.findOne(id);
    table.status = status;
    return this.tablesRepo.save(table);
  }
}
