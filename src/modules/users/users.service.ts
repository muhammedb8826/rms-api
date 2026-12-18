import {randomUUID} from 'node:crypto';
import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { hash } from 'bcrypt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { flagsFromPermissions } from '../../common/constants/permissions';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { UserRole } from '../../common/enums';
import {
  PaginatedResult,
  normalizeSortOrder,
  paginateRepository,
} from '../../common/utils/pagination.util';
import { PermissionsService } from '../permissions/permissions.service';
import { StaffService } from '../staff/staff.service';
import { CreateUserDto } from './dto/create-user.dto';
import { User } from './user.entity';

export type PublicUser = Omit<
  User,
  'passwordHash' | 'shifts' | 'attendanceRecords'
> & { permissions: string[] };

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    @Inject(forwardRef(() => PermissionsService))
    private readonly permissionsService: PermissionsService,
    @Inject(forwardRef(() => StaffService))
    private readonly staffService: StaffService,
  ) {}

  async toPublicUser(user: User): Promise<PublicUser> {
    const { passwordHash: _passwordHash, ...publicUser } = user;
    const permissions =
      await this.permissionsService.getEffectivePermissionCodes(user.id);
    const flags = flagsFromPermissions(permissions);
    return {
      ...(publicUser as Omit<
        User,
        'passwordHash' | 'shifts' | 'attendanceRecords'
      >),
      ...flags,
      permissions,
    };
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
    const passwordHash = await hash(randomUUID(), 10);

    const user = await this.create({
      name: dto.name.trim(),
      email: dto.email.trim().toLowerCase(),
      passwordHash,
      role,
      hourlyRate: dto.hourlyRate ?? 0,
      phone: dto.phone?.trim() || null,
      avatarUrl: dto.avatarUrl?.trim() || null,
      address: dto.address?.trim() || null,
      hireDate: dto.hireDate || null,
      employmentType: dto.employmentType?.trim() || null,
      notes: dto.notes?.trim() || null,
      assignedTableIds: dto.assignedTableIds?.length
        ? dto.assignedTableIds
        : null,
      canAccessCashDrawer: false,
      canVoidOrders: false,
      canViewSensitiveReports: false,
    });

    if (dto.permissionCodes?.length) {
      await this.permissionsService.updateUserPermissions(user.id, {
        permissionCodes: dto.permissionCodes,
      });
    } else {
      await this.permissionsService.applyRoleDefaultsToUser(user.id, role);
    }

    if (dto.firstShift) {
      await this.staffService.createShift({
        employeeId: user.id,
        startTime: dto.firstShift.startTime,
        endTime: dto.firstShift.endTime,
        notes: dto.firstShift.notes,
      });
    }

    return this.toPublicUser(await this.findById(user.id));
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
    const items = await Promise.all(
      result.items.map((user) => this.toPublicUser(user)),
    );
    return new PaginatedResult(items, result.meta);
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
    const user = await this.usersRepo.save(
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
    await this.permissionsService.applyRoleDefaultsToUser(
      user.id,
      UserRole.OWNER,
    );
    return user;
  }
}
