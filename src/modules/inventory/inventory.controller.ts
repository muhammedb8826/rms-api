import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import {
  AdjustStockDto,
  CreateIngredientDto,
  CreatePurchaseOrderDto,
} from './dto/inventory.dto';
import { InventoryService } from './inventory.service';

@Controller('inventory')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.OWNER, UserRole.MANAGER)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Post('ingredients')
  createIngredient(@Body() dto: CreateIngredientDto) {
    return this.inventoryService.createIngredient(dto);
  }

  @Get('ingredients')
  findIngredients() {
    return this.inventoryService.findIngredients();
  }

  @Patch('ingredients/:id/stock')
  adjustStock(@Param('id') id: string, @Body() dto: AdjustStockDto) {
    return this.inventoryService.adjustStock(id, dto);
  }

  @Get('alerts/low-stock')
  lowStock() {
    return this.inventoryService.lowStockAlerts();
  }

  @Post('purchase-orders')
  createPo(
    @Body() dto: CreatePurchaseOrderDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.inventoryService.createPurchaseOrder(dto, user.id);
  }

  @Post('purchase-orders/from-low-stock')
  createPoFromLowStock(@CurrentUser() user: { id: string }) {
    return this.inventoryService.createPurchaseOrderFromLowStock(user.id);
  }

  @Get('purchase-orders')
  listPos() {
    return this.inventoryService.listPurchaseOrders();
  }

  @Post('purchase-orders/:id/send')
  sendPo(@Param('id') id: string) {
    return this.inventoryService.sendPurchaseOrder(id);
  }

  @Post('purchase-orders/:id/receive')
  receivePo(@Param('id') id: string) {
    return this.inventoryService.receivePurchaseOrder(id);
  }
}
