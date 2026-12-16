import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hash } from 'bcrypt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { UserRole } from '../../common/enums';
import {
  PaginatedResult,
  normalizeSortOrder,
  paginateRepository,
} from '../../common/utils/pagination.util';
import { CreateUserDto } from './dto/create-user.dto';
import { User } from './user.entity';

export type PublicUser = Omit<User, 'passwordHash' | 'shifts' | 'attendanceRecords'>;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
  ) {}

  toPublicUser(user: User): PublicUser {
    const { passwordHash: _passwordHash, ...publicUser } = user;
    return publicUser as PublicUser;
  }

  async create(data: Partial<User>): Promise<User> {
    const existing = await this.usersRepo.findOne({
      where: { email: data.email },
    });
    if (existing) {
      throw new ConflictException('Email already registered');
    }
    const user = this.usersRepo.create(data);
    return this.usersRepo.save(user);
  }

  async createStaff(dto: CreateUserDto): Promise<PublicUser> {
    const role = dto.role ?? UserRole.WAITER;
    const passwordHash = await hash(dto.password, 10);

    const user = await this.create({
      name: dto.name,
      email: dto.email,
      passwordHash,
      role,
      hourlyRate: dto.hourlyRate ?? 0,
      ...this.defaultPermissions(role),
    });

    return this.toPublicUser(user);
  }

  findByEmail(email: string) {
    return this.usersRepo.findOne({ where: { email } });
  }

  async findById(id: string) {
    const user = await this.usersRepo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async findPublicById(id: string) {
    return this.toPublicUser(await this.findById(id));
  }

  async findAll(query: PaginationQueryDto = {}) {
    const sortBy = query.sortBy === 'name' ? 'name' : 'createdAt';
    const result = await paginateRepository(this.usersRepo, query, {
      order: { [sortBy]: normalizeSortOrder(query.sortOrder) },
    });
    return new PaginatedResult(
      result.items.map((user) => this.toPublicUser(user)),
      result.meta,
    );
  }

  async updatePermissions(
    id: string,
    data: Partial<
      Pick<
        User,
        | 'role'
        | 'canAccessCashDrawer'
        | 'canVoidOrders'
        | 'canViewSensitiveReports'
        | 'isActive'
        | 'hourlyRate'
      >
    >,
  ) {
    const user = await this.findById(id);
    Object.assign(user, data);
    return this.toPublicUser(await this.usersRepo.save(user));
  }

  async updatePassword(userId: string, passwordHash: string) {
    const user = await this.findById(userId);
    user.passwordHash = passwordHash;
    return this.usersRepo.save(user);
  }

  /**
   * First-boot only: creates the owner when the users table is empty.
   * Never overwrites an existing password.
   */
  async seedAdminIfEmpty(data: {
    name: string;
    email: string;
    password: string;
  }): Promise<{ created: boolean; email: string }> {
    const count = await this.usersRepo.count();
    if (count > 0) {
      return { created: false, email: data.email };
    }

    await this.createAdmin(data);
    return { created: true, email: data.email };
  }

  /**
   * Creates the owner if missing. Never overwrites an existing password.
   */
  async upsertAdmin(data: {
    name: string;
    email: string;
    password: string;
  }): Promise<{ created: boolean; email: string }> {
    const existing = await this.findByEmail(data.email);
    if (existing) {
      return { created: false, email: data.email };
    }

    await this.createAdmin(data);
    return { created: true, email: data.email };
  }

  private async createAdmin(data: {
    name: string;
    email: string;
    password: string;
  }) {
    const passwordHash = await hash(data.password, 10);
    return this.usersRepo.save(
      this.usersRepo.create({
        name: data.name,
        email: data.email,
        passwordHash,
        role: UserRole.OWNER,
        hourlyRate: 0,
        isActive: true,
        canAccessCashDrawer: true,
        canVoidOrders: true,
        canViewSensitiveReports: true,
      }),
    );
  }

  private defaultPermissions(role: UserRole) {
    switch (role) {
      case UserRole.OWNER:
      case UserRole.MANAGER:
        return {
          canAccessCashDrawer: true,
          canVoidOrders: true,
          canViewSensitiveReports: true,
        };
      case UserRole.CASHIER:
        return {
          canAccessCashDrawer: true,
          canVoidOrders: false,
          canViewSensitiveReports: false,
        };
      default:
        return {
          canAccessCashDrawer: false,
          canVoidOrders: false,
          canViewSensitiveReports: false,
        };
    }
  }
}
