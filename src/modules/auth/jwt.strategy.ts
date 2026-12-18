import { TerminalService, type Operator } from './terminal.service';
import { UsersService } from '../users/users.service';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { flagsFromPermissions } from '../../common/constants/permissions';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private users: UsersService,
    private terminals: TerminalService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      algorithms: ['HS256'],
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: {
    provider: string;
    terminalId?: string;
    sid?: string;
    iat: number;
    sub: string;
    email: string;
    role: string;
    permissions?: string[];
    canAccessCashDrawer?: boolean;
    canVoidOrders?: boolean;
    canViewSensitiveReports?: boolean;
  }) {
    if (!['keycloak', 'pin'].includes(payload.provider))
      throw new UnauthorizedException();
    const staff = await this.users.findById(payload.sub);
    if (
      !staff.isActive ||
      staff.role !== payload.role ||
      staff.email !== payload.email
    )
      throw new UnauthorizedException();
    if (payload.provider === 'pin')
      await this.terminals.validate({
        ...payload,
        id: staff.id,
        role: staff.role,
      } as Operator);
    const permissions = payload.permissions ?? [];
    const flags =
      permissions.length > 0
        ? flagsFromPermissions(permissions)
        : {
            canAccessCashDrawer: Boolean(payload.canAccessCashDrawer),
            canVoidOrders: Boolean(payload.canVoidOrders),
            canViewSensitiveReports: Boolean(payload.canViewSensitiveReports),
          };

    return {
      id: payload.sub,
      terminalId: payload.terminalId,
      sid: payload.sid,
      enrolledAt: payload.provider === 'keycloak' ? payload.iat : undefined,
      email: payload.email,
      role: payload.role,
      permissions,
      ...flags,
    };
  }
}
