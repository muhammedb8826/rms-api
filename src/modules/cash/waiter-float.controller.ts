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
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import {
  CloseWaiterFloatDto,
  OpenWaiterFloatDto,
} from './dto/waiter-float.dto';
import { WaiterFloatService } from './waiter-float.service';

@Controller('waiter-floats')
@UseGuards(JwtAuthGuard, RolesGuard)
export class WaiterFloatController {
  constructor(private readonly waiterFloatService: WaiterFloatService) {}

  @Get('open')
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER, UserRole.WAITER)
  listOpen() {
    return this.waiterFloatService.listOpen();
  }

  @Get()
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER)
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
  currentForWaiter(@Param('waiterId') waiterId: string) {
    return this.waiterFloatService.getOpenForWaiter(waiterId);
  }

  @Post('open')
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER)
  open(
    @Body() dto: OpenWaiterFloatDto,
    @CurrentUser() user: { id: string; canAccessCashDrawer: boolean },
  ) {
    if (!user.canAccessCashDrawer) {
      throw new ForbiddenException('No cash drawer access');
    }
    return this.waiterFloatService.open(dto, user.id);
  }

  @Post('waiter/:waiterId/close')
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER)
  close(
    @Param('waiterId') waiterId: string,
    @Body() dto: CloseWaiterFloatDto,
    @CurrentUser() user: { id: string; canAccessCashDrawer: boolean },
  ) {
    if (!user.canAccessCashDrawer) {
      throw new ForbiddenException('No cash drawer access');
    }
    return this.waiterFloatService.close(waiterId, dto, user.id);
  }
}
