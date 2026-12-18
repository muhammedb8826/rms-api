import { RequireApproval } from '../../common/decorators/approval.decorator';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiMessage } from '../../common/decorators/api-message.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import {
  AddOrderItemDto,
  ApplyDiscountDto,
  CreateOrderDto,
  UpdateOrderStatusDto,
} from './dto/order.dto';
import { OrderQueryDto } from './dto/order-query.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @RequireApproval('new-order')
  @Post()
  @ApiMessage('Order created successfully')
  create(@Body() dto: CreateOrderDto, @CurrentUser() user: { id: string }) {
    return this.ordersService.create(dto, user.id);
  }

  @Get()
  findAll(@Query() query: OrderQueryDto) {
    return this.ordersService.findAll(query);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.ordersService.findOne(id);
  }

  @Post(':id/send-to-kitchen')
  sendToKitchen(@Param('id') id: string) {
    return this.ordersService.sendToKitchen(id);
  }

  @Post(':id/settle-advance')
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER)
  @RequirePermissions('waiter_float.write')
  @ApiMessage('Advance settled — kitchen released')
  settleAdvance(@Param('id') id: string) {
    return this.ordersService.settleAdvance(id);
  }

  @RequireApproval('order-status')
  @Patch(':id/status')
  updateStatus(@Param('id') id: string, @Body() dto: UpdateOrderStatusDto) {
    return this.ordersService.updateStatus(id, dto);
  }

  @RequireApproval('discount')
  @Patch(':id/discount')
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CASHIER)
  @RequirePermissions('orders.discount')
  applyDiscount(@Param('id') id: string, @Body() dto: ApplyDiscountDto) {
    return this.ordersService.applyDiscount(id, dto);
  }

  @Post(':id/items')
  addItem(@Param('id') id: string, @Body() dto: AddOrderItemDto) {
    return this.ordersService.addItem(id, dto);
  }

  @RequireApproval('void')
  @Delete(':id/items/:itemId')
  removeItem(@Param('id') id: string, @Param('itemId') itemId: string) {
    return this.ordersService.removeItem(id, itemId);
  }

  @Post(':id/items/:itemId/void')
  @RequireApproval('void')
  @RequirePermissions('orders.void')
  voidItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @CurrentUser()
    user: {
      role?: string;
      permissions?: string[];
      canVoidOrders?: boolean;
    },
  ) {
    return this.ordersService.voidItem(id, itemId, user);
  }
}
