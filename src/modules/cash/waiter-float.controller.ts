import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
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
import {
  CloseWaiterFloatDto,
  OpenWaiterFloatDto,
} from './dto/waiter-float.dto';
import { WaiterFloatService } from './waiter-float.service';

@Controller('waiter-floats')
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
export class WaiterFloatController {
  constructor(private readonly waiterFloatService: WaiterFloatService) {}

  @Get('open')
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER, UserRole.WAITER)
  @RequirePermissions('waiter_float.read')
  listOpen() {
    return this.waiterFloatService.listOpen();
  }

  @Get()
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER)
  @RequirePermissions('waiter_float.read')
  list() {
    return this.waiterFloatService.list();
  }

  @Get('waiter/:waiterId')
  @Roles(
    UserRole.OWNER,
    UserRole.MANAGER,
    UserRole.CASHIER,
    UserRole.WAITER,
  )
  @RequirePermissions('waiter_float.read')
  currentForWaiter(@Param('waiterId') waiterId: string) {
    return this.waiterFloatService.getOpenForWaiter(waiterId);
  }

  @Post('open')
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER)
  @RequirePermissions('waiter_float.write', 'cash.drawer')
  open(
    @Body() dto: OpenWaiterFloatDto,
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
    return this.waiterFloatService.open(dto, user.id);
  }

  @Post('waiter/:waiterId/close')
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER)
  @RequirePermissions('waiter_float.write', 'cash.drawer')
  close(
    @Param('waiterId') waiterId: string,
    @Body() dto: CloseWaiterFloatDto,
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
    return this.waiterFloatService.close(waiterId, dto, user.id);
  }
}
