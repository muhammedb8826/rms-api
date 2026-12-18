import { exchange, CodeDto } from './keycloak';
import { RestaurantSettings } from '../settings/restaurant-settings.entity';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { flagsFromPermissions } from '../../common/constants/permissions';
import { UserRole } from '../../common/enums';
import { PermissionsService } from '../permissions/permissions.service';
import { UsersService } from '../users/users.service';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly permissionsService: PermissionsService,
    private readonly jwtService: JwtService,
    @InjectRepository(RestaurantSettings)
    private readonly settings: Repository<RestaurantSettings>,
  ) {}

  async keycloak(dto: CodeDto) {
    const user = await this.usersService.findByEmail(await exchange(dto));
    if (!user?.isActive)
      throw new UnauthorizedException(
        'No active RMS staff account for this email',
      );
    return this.buildAuthResponse(user);
  }
  async buildAuthResponse(
    user: {
      id: string;
      email: string;
      name: string;
      role: UserRole;
    },
    session?: {
      terminalId: string;
      sid: string;
      timeout: number;
      expiresAt: Date;
    },
  ) {
    const permissions =
      await this.permissionsService.getEffectivePermissionCodes(user.id);
    const flags = flagsFromPermissions(permissions);

    const payload = {
      sub: user.id,
      provider: session ? 'pin' : 'keycloak',
      terminalId: session?.terminalId,
      sid: session?.sid,
      email: user.email,
      role: user.role,
      permissions,
      ...flags,
    };

    const settings = await this.settings.manager.findOne(RestaurantSettings, {
      where: {},
      order: { createdAt: 'ASC' },
    });
    const minutes = Number(
      settings?.preferences.security?.['Session lifetime (minutes)'],
    );
    return {
      accessToken: this.jwtService.sign(payload, {
        expiresIn: Math.min(
          (minutes || 720) * 60,
          session
            ? Math.floor((+session.expiresAt - Date.now()) / 1000)
            : Infinity,
        ),
      }),
      user: {
        terminalTimeout: session?.timeout,
        terminalId: session?.terminalId,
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
