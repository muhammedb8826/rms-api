import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hash } from 'bcrypt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserRole } from '../../common/enums';
import { CreateUserDto } from './dto/create-user.dto';
import { User } from './user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
  ) {}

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

  async createStaff(dto: CreateUserDto): Promise<User> {
    const role = dto.role ?? UserRole.WAITER;
    const passwordHash = await hash(dto.password, 10);

    return this.create({
      name: dto.name,
      email: dto.email,
      passwordHash,
      role,
      hourlyRate: dto.hourlyRate ?? 0,
      ...this.defaultPermissions(role),
    });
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

  findAll() {
    return this.usersRepo.find({
      select: [
        'id',
        'name',
        'email',
        'role',
        'hourlyRate',
        'isActive',
        'canAccessCashDrawer',
        'canVoidOrders',
        'canViewSensitiveReports',
        'createdAt',
      ],
    });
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
    return this.usersRepo.save(user);
  }

  async seedAdmin(data: {
    name: string;
    email: string;
    password: string;
  }): Promise<User> {
    const existing = await this.findByEmail(data.email);
    if (existing) {
      return existing;
    }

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
