import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';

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
    canAccessCashDrawer: boolean;
    canVoidOrders: boolean;
    canViewSensitiveReports: boolean;
  }) {
    return {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
      canAccessCashDrawer: payload.canAccessCashDrawer,
      canVoidOrders: payload.canVoidOrders,
      canViewSensitiveReports: payload.canViewSensitiveReports,
    };
  }
}
