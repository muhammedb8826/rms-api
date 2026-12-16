import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import {
  normalizeSortOrder,
  paginateRepository,
} from '../../common/utils/pagination.util';
import { CreateCustomerDto, UpdateCustomerDto } from './dto/customer.dto';
import { Customer } from './customer.entity';

@Injectable()
export class CustomersService {
  constructor(
    @InjectRepository(Customer)
    private readonly customersRepo: Repository<Customer>,
  ) {}

  create(dto: CreateCustomerDto) {
    return this.customersRepo.save(
      this.customersRepo.create({
        name: dto.name,
        phone: dto.phone ?? null,
        email: dto.email ?? null,
        notes: dto.notes ?? null,
      }),
    );
  }

  findAll(query: PaginationQueryDto = {}) {
    const search = query.search?.trim();
    const sortBy =
      query.sortBy === 'createdAt' || query.sortBy === 'phone'
        ? query.sortBy
        : 'name';

    return paginateRepository(this.customersRepo, query, {
      where: search
        ? [
            { name: ILike(`%${search}%`) },
            { phone: ILike(`%${search}%`) },
            { email: ILike(`%${search}%`) },
          ]
        : undefined,
      order: { [sortBy]: normalizeSortOrder(query.sortOrder || 'ASC') },
    });
  }

  async findOne(id: string) {
    const customer = await this.customersRepo.findOne({ where: { id } });
    if (!customer) {
      throw new NotFoundException('Customer not found');
    }
    return customer;
  }

  async update(id: string, dto: UpdateCustomerDto) {
    const customer = await this.findOne(id);
    Object.assign(customer, dto);
    return this.customersRepo.save(customer);
  }
}
