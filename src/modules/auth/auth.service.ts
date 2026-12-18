import { exchange, CodeDto } from './keycloak';
import { RestaurantSettings } from '../settings/restaurant-settings.entity';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare, hash } from 'bcrypt';
import { flagsFromPermissions } from '../../common/constants/permissions';
import { UserRole } from '../../common/enums';
import { PermissionsService } from '../permissions/permissions.service';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { EnrollPosDto, UnlockPosDto } from './dto/auth.dto';
import { createHash, randomBytes } from 'node:crypto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PosEnrollment } from './pos-enrollment.entity';

function digest(key: string) {
  return createHash('sha256')
    .update('keycloak-pos-v1:')
    .update(key)
    .digest('hex');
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
    if (!user.isActive || user.role !== UserRole.WAITER) {
      throw new UnauthorizedException('Active waiter required');
    }
    const settings = await this.enrollments.manager.findOne(
      RestaurantSettings,
      { where: {}, order: { createdAt: 'ASC' } },
    );
    if (
      settings?.preferences['staff-config']?.[
        'Enable fast employee switching'
      ] === false
    )
      throw new UnauthorizedException(
        'PIN enrollment disabled by restaurant policy',
      );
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
    const settings = await this.enrollments.manager.findOne(
      RestaurantSettings,
      { where: {}, order: { createdAt: 'ASC' } },
    );
    const attempts = Number(
      settings?.preferences.security?.['POS PIN max attempts'] ?? 5,
    );
    if (
      settings?.preferences['staff-config']?.[
        'Enable fast employee switching'
      ] === false
    )
      throw new UnauthorizedException(
        'PIN switching disabled. Sign in with Keycloak.',
      );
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
          entry.failures >= attempts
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
        'Invalid PIN or expired enrollment. Sign in with Keycloak if locked.',
      );
    return this.buildAuthResponse(waiter);
  }

  async keycloak(dto: CodeDto) {
    const user = await this.usersService.findByEmail(await exchange(dto));
    if (!user?.isActive)
      throw new UnauthorizedException(
        'No active RMS staff account for this email',
      );
    return this.buildAuthResponse(user, true);
  }
  private async buildAuthResponse(
    user: {
      id: string;
      email: string;
      name: string;
      role: UserRole;
    },
    verified = false,
  ) {
    const permissions =
      await this.permissionsService.getEffectivePermissionCodes(user.id);
    const flags = flagsFromPermissions(permissions);

    const payload = {
      sub: user.id,
      provider: verified ? 'keycloak' : 'pin',
      email: user.email,
      role: user.role,
      permissions,
      ...flags,
    };

    const settings = await this.enrollments.manager.findOne(
      RestaurantSettings,
      { where: {}, order: { createdAt: 'ASC' } },
    );
    const minutes = Number(
      settings?.preferences.security?.['Session lifetime (minutes)'],
    );
    return {
      accessToken: this.jwtService.sign(payload, {
        expiresIn: verified
          ? (minutes || 720) * 60
          : Math.min(minutes || 720, 720) * 60,
      }),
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
