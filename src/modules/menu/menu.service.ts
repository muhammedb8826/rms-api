import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import {
  normalizeSortOrder,
  paginateRepository,
} from '../../common/utils/pagination.util';
import { MenuCategory } from './menu-category.entity';
import { MenuItem } from './menu-item.entity';
import { RestaurantRecord } from '../settings/restaurant-record.entity';
import { randomUUID } from 'node:crypto';
import {
  CreateCategoryDto,
  CreateMenuItemDto,
  UpdateMenuItemDto,
} from './dto/menu.dto';

@Injectable()
export class MenuService {
  constructor(
    @InjectRepository(MenuCategory)
    private readonly categoriesRepo: Repository<MenuCategory>,
    @InjectRepository(MenuItem)
    private readonly itemsRepo: Repository<MenuItem>,
  ) {}

  createCategory(dto: CreateCategoryDto) {
    const category = this.categoriesRepo.create(dto);
    return this.categoriesRepo.save(category);
  }

  findCategories() {
    return this.categoriesRepo.find({
      relations: ['items'],
      order: { sortOrder: 'ASC', name: 'ASC' },
    });
  }

  async createItem(dto: CreateMenuItemDto) {
    const category = await this.categoriesRepo.findOne({
      where: { id: dto.categoryId },
    });
    if (!category) {
      throw new NotFoundException('Category not found');
    }
    const item = this.itemsRepo.create(dto);
    return this.itemsRepo.save(item);
  }

  findItems(query: PaginationQueryDto = {}) {
    const search = query.search?.trim();
    return paginateRepository(this.itemsRepo, query, {
      where: search ? { name: ILike(`%${search}%`) } : undefined,
      relations: ['category'],
      order: { name: normalizeSortOrder(query.sortOrder || 'ASC') },
    });
  }

  async findItem(id: string) {
    const item = await this.itemsRepo.findOne({
      where: { id },
      relations: ['category'],
    });
    if (!item) {
      throw new NotFoundException('Menu item not found');
    }
    return item;
  }

  async updateItem(id: string, dto: UpdateMenuItemDto, actor: string) {
    return this.itemsRepo.manager.transaction(async (manager) => {
      const item = await manager.findOne(MenuItem, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!item) throw new NotFoundException('Menu item not found');
      const changed = Object.keys(dto).filter(
        (key) => dto[key] !== undefined && dto[key] !== item[key],
      );
      const saved = await manager.save(Object.assign(item, dto));
      if (changed.length) {
        await manager.insert(RestaurantRecord, {
          module: 'publication-history',
          fields: {
            Revision: randomUUID(),
            Branch: 'Restaurant',
            Changes:
              saved.name +
              ' · ' +
              changed
                .map((key) =>
                  key === 'isAvailable'
                    ? saved.isAvailable
                      ? 'Available'
                      : 'Unavailable'
                    : key,
                )
                .join(', '),
            'Published by': actor,
            'Effective date': new Date().toISOString(),
            Status: 'Published',
          },
        });
      }
      return saved;
    });
  }

  async removeItem(id: string) {
    const item = await this.findItem(id);
    await this.itemsRepo.remove(item);
    return { deleted: true };
  }
}
