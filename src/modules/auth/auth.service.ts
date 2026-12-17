import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare, hash } from 'bcrypt';
import { flagsFromPermissions } from '../../common/constants/permissions';
import { UserRole } from '../../common/enums';
import { PermissionsService } from '../permissions/permissions.service';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import {
  ChangePasswordDto,
  LoginDto,
  EnrollPosDto,
  UnlockPosDto,
} from './dto/auth.dto';
import { createHash, randomBytes } from 'node:crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PosEnrollment } from './pos-enrollment.entity';

function digest(key: string) {
  return createHash('sha256').update(key).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly permissionsService: PermissionsService,
    private readonly jwtService: JwtService,
    @InjectRepository(PosEnrollment)
    private readonly enrollments: Repository<PosEnrollment>,
  ) {}

  async enroll(userId: string, dto: EnrollPosDto) {
    const user = await this.usersService.findById(userId);
    if (
      !user.isActive ||
      user.role !== UserRole.WAITER ||
      !(await compare(dto.password, user.passwordHash))
    ) {
      throw new UnauthorizedException(
        'Active waiter and correct password required',
      );
    }
    const key = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 12 * 3600000);
    await this.enrollments.upsert(
      {
        userId,
        keyHash: digest(key),
        pinHash: await hash(dto.pin, 10),
        failures: 0,
        expiresAt,
      },
      ['userId'],
    );
    return { userId, name: user.name, key, expiresAt };
  }

  async unlock(dto: UnlockPosDto) {
    // Commit failed attempts before raising the authentication error.
    const waiter = await this.enrollments.manager.transaction(
      async (manager) => {
        const repo = manager.getRepository(PosEnrollment);
        const entry = await repo.findOne({
          where: { userId: dto.userId, keyHash: digest(dto.key) },
          lock: { mode: 'pessimistic_write' },
        });
        if (
          !entry ||
          entry.expiresAt.getTime() <= Date.now() ||
          entry.failures >= 5
        )
          return null;
        if (!(await compare(dto.pin, entry.pinHash))) {
          await repo.increment({ userId: entry.userId }, 'failures', 1);
          return null;
        }
        const user = await manager.findOneBy(User, { id: entry.userId });
        if (!user?.isActive || user.role !== UserRole.WAITER) return null;
        await repo.update(entry.userId, { failures: 0 });
        return user;
      },
    );
    if (!waiter)
      throw new UnauthorizedException(
        'Invalid PIN or expired enrollment. Sign in with your password after five attempts.',
      );
    return this.buildAuthResponse(waiter);
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await compare(dto.password, user.passwordHash);
    if (!valid || !user.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.buildAuthResponse(user);
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.usersService.findById(userId);
    const valid = await compare(dto.currentPassword, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const passwordHash = await hash(dto.newPassword, 10);
    await this.usersService.updatePassword(user.id, passwordHash);
    await this.enrollments.delete({ userId });

    return { message: 'Password updated successfully' };
  }

  private async buildAuthResponse(user: {
    id: string;
    email: string;
    name: string;
    role: UserRole;
  }) {
    const permissions =
      await this.permissionsService.getEffectivePermissionCodes(user.id);
    const flags = flagsFromPermissions(permissions);

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      permissions,
      ...flags,
    };

    return {
      accessToken: this.jwtService.sign(payload),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        permissions,
        ...flags,
      },
    };
  }
}
