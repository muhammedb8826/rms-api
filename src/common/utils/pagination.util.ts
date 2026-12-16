import {
  FindManyOptions,
  FindOptionsOrder,
  FindOptionsWhere,
  ObjectLiteral,
  Repository,
  SelectQueryBuilder,
} from 'typeorm';
import { PaginationQueryDto } from '../dto/pagination-query.dto';
import { PaginationMeta } from '../interfaces/api-response.interface';

export class PaginatedResult<T> {
  constructor(
    public readonly items: T[],
    public readonly meta: PaginationMeta,
  ) {}
}

export function buildPaginationMeta(
  total: number,
  page: number,
  limit: number,
): PaginationMeta {
  const safePage = Math.max(page, 1);
  const safeLimit = Math.max(limit, 1);
  const totalPages = Math.max(Math.ceil(total / safeLimit), 0);

  return {
    page: safePage,
    limit: safeLimit,
    total,
    totalPages,
    hasNextPage: safePage < totalPages,
    hasPreviousPage: safePage > 1 && totalPages > 0,
  };
}

export function getSkipTake(query: PaginationQueryDto): {
  page: number;
  limit: number;
  skip: number;
  take: number;
} {
  const page = Number(query.page) > 0 ? Number(query.page) : 1;
  const limit = Number(query.limit) > 0 ? Number(query.limit) : 50;
  return {
    page,
    limit,
    skip: (page - 1) * limit,
    take: limit,
  };
}

export function normalizeSortOrder(sortOrder?: string): 'ASC' | 'DESC' {
  return String(sortOrder || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
}

export async function paginateRepository<T extends ObjectLiteral>(
  repo: Repository<T>,
  query: PaginationQueryDto,
  options: {
    where?: FindOptionsWhere<T> | FindOptionsWhere<T>[];
    relations?: string[];
    order?: FindOptionsOrder<T>;
  } = {},
): Promise<PaginatedResult<T>> {
  const { page, limit, skip, take } = getSkipTake(query);
  const findOptions: FindManyOptions<T> = {
    where: options.where,
    relations: options.relations,
    order: options.order,
    skip,
    take,
  };
  const [items, total] = await repo.findAndCount(findOptions);
  return new PaginatedResult(items, buildPaginationMeta(total, page, limit));
}

export async function paginateQueryBuilder<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  query: PaginationQueryDto,
): Promise<PaginatedResult<T>> {
  const { page, limit, skip, take } = getSkipTake(query);
  qb.skip(skip).take(take);
  const [items, total] = await qb.getManyAndCount();
  return new PaginatedResult(items, buildPaginationMeta(total, page, limit));
}
