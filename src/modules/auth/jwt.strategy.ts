import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { flagsFromPermissions } from '../../common/constants/permissions';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_SECRET', 'dev-secret-change-me'),
    });
  }

  validate(payload: {
    sub: string;
    email: string;
    role: string;
    permissions?: string[];
    canAccessCashDrawer?: boolean;
    canVoidOrders?: boolean;
    canViewSensitiveReports?: boolean;
  }) {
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
      email: payload.email,
      role: payload.role,
      permissions,
      ...flags,
    };
  }
}
