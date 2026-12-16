import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { hasPermission } from '../../common/utils/permission-check.util';
import { CloseCashSessionDto, OpenCashSessionDto } from './dto/cash.dto';
import { CashService } from './cash.service';

@Controller('cash/sessions')
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
export class CashController {
  constructor(private readonly cashService: CashService) {}

  @Get('current')
  current() {
    return this.cashService.getCurrent();
  }

  @Get()
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER)
  @RequirePermissions('cash.read')
  list() {
    return this.cashService.list();
  }

  @Post('open')
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER)
  @RequirePermissions('cash.write', 'cash.drawer')
  open(
    @Body() dto: OpenCashSessionDto,
    @CurrentUser()
    user: {
      id: string;
      role?: string;
      permissions?: string[];
      canAccessCashDrawer?: boolean;
    },
  ) {
    if (!hasPermission(user, 'cash.drawer')) {
      throw new ForbiddenException('No cash drawer access');
    }
    return this.cashService.open(dto, user.id);
  }

  @Post('close')
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER)
  @RequirePermissions('cash.write', 'cash.drawer')
  close(
    @Body() dto: CloseCashSessionDto,
    @CurrentUser()
    user: {
      id: string;
      role?: string;
      permissions?: string[];
      canAccessCashDrawer?: boolean;
    },
  ) {
    if (!hasPermission(user, 'cash.drawer')) {
      throw new ForbiddenException('No cash drawer access');
    }
    return this.cashService.close(dto, user.id);
  }
}
