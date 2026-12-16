import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import {
  normalizeSortOrder,
  paginateRepository,
} from '../../common/utils/pagination.util';
import { CreateSupplierDto, UpdateSupplierDto } from './dto/supplier.dto';
import { Supplier } from './supplier.entity';

@Injectable()
export class SuppliersService {
  constructor(
    @InjectRepository(Supplier)
    private readonly suppliersRepo: Repository<Supplier>,
  ) {}

  create(dto: CreateSupplierDto) {
    return this.suppliersRepo.save(
      this.suppliersRepo.create({
        name: dto.name,
        contactName: dto.contactName ?? null,
        phone: dto.phone ?? null,
        email: dto.email ?? null,
        address: dto.address ?? null,
        notes: dto.notes ?? null,
        isActive: true,
      }),
    );
  }

  findAll(query: PaginationQueryDto = {}) {
    const search = query.search?.trim();
    return paginateRepository(this.suppliersRepo, query, {
      where: search
        ? [
            { name: ILike(`%${search}%`) },
            { contactName: ILike(`%${search}%`) },
            { phone: ILike(`%${search}%`) },
          ]
        : undefined,
      order: { name: normalizeSortOrder(query.sortOrder || 'ASC') },
    });
  }

  async findOne(id: string) {
    const supplier = await this.suppliersRepo.findOne({ where: { id } });
    if (!supplier) {
      throw new NotFoundException('Supplier not found');
    }
    return supplier;
  }

  async findByName(name: string) {
    return this.suppliersRepo.findOne({ where: { name } });
  }

  async update(id: string, dto: UpdateSupplierDto) {
    const supplier = await this.findOne(id);
    Object.assign(supplier, dto);
    return this.suppliersRepo.save(supplier);
  }
}
