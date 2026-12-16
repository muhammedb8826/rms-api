import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CloseCashSessionDto, OpenCashSessionDto } from './dto/cash.dto';
import { CashService } from './cash.service';

@Controller('cash/sessions')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CashController {
  constructor(private readonly cashService: CashService) {}

  @Get('current')
  current() {
    return this.cashService.getCurrent();
  }

  @Get()
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER)
  list() {
    return this.cashService.list();
  }

  @Post('open')
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER)
  open(
    @Body() dto: OpenCashSessionDto,
    @CurrentUser() user: { id: string; canAccessCashDrawer: boolean },
  ) {
    if (!user.canAccessCashDrawer) {
      throw new ForbiddenException('No cash drawer access');
    }
    return this.cashService.open(dto, user.id);
  }

  @Post('close')
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER)
  close(
    @Body() dto: CloseCashSessionDto,
    @CurrentUser() user: { id: string; canAccessCashDrawer: boolean },
  ) {
    if (!user.canAccessCashDrawer) {
      throw new ForbiddenException('No cash drawer access');
    }
    return this.cashService.close(dto, user.id);
  }
}
