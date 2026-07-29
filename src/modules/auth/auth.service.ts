import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/auth.dto';
import { UserRole } from '../../common/enums';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid || !user.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.buildAuthResponse(user);
  }

  private buildAuthResponse(user: {
    id: string;
    email: string;
    name: string;
    role: UserRole;
    canAccessCashDrawer: boolean;
    canVoidOrders: boolean;
    canViewSensitiveReports: boolean;
  }) {
    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      canAccessCashDrawer: user.canAccessCashDrawer,
      canVoidOrders: user.canVoidOrders,
      canViewSensitiveReports: user.canViewSensitiveReports,
    };

    return {
      accessToken: this.jwtService.sign(payload),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        canAccessCashDrawer: user.canAccessCashDrawer,
        canVoidOrders: user.canVoidOrders,
        canViewSensitiveReports: user.canViewSensitiveReports,
      },
    };
  }
}
