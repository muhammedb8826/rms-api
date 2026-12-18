import { RequireApproval } from '../../common/decorators/approval.decorator';
import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ProcessPaymentDto, RefundPaymentDto } from './dto/payment.dto';
import { PaymentsService } from './payments.service';

@Controller('payments')
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post()
  @RequirePermissions('payments.write')
  process(
    @Body() dto: ProcessPaymentDto,
    @CurrentUser()
    user: {
      id: string;
      role?: string;
      permissions?: string[];
      canAccessCashDrawer?: boolean;
    },
  ) {
    return this.paymentsService.process(dto, user);
  }

  @Post(':id/refund')
  @RequireApproval('refund')
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER)
  @RequirePermissions('payments.refund')
  refund(
    @Param('id') id: string,
    @Body() dto: RefundPaymentDto,
    @CurrentUser()
    user: {
      id: string;
      role?: string;
      permissions?: string[];
      canVoidOrders?: boolean;
    },
  ) {
    return this.paymentsService.refund(id, dto, user);
  }

  @Get('order/:orderId')
  findByOrder(@Param('orderId') orderId: string) {
    return this.paymentsService.findByOrder(orderId);
  }
}
