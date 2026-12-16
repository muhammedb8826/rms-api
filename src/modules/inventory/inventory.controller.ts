import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiMessage } from '../../common/decorators/api-message.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { UserRole } from '../../common/enums';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import {
  AdjustStockDto,
  CreateIngredientDto,
  CreatePurchaseOrderDto,
} from './dto/inventory.dto';
import { InventoryMovementQueryDto } from './dto/inventory-query.dto';
import { InventoryService } from './inventory.service';

@Controller('inventory')
@UseGuards(JwtAuthGuard, RolesGuard)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  @Post('ingredients')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  @ApiMessage('Ingredient created successfully')
  createIngredient(@Body() dto: CreateIngredientDto) {
    return this.inventoryService.createIngredient(dto);
  }

  @Get('ingredients')
  @Roles(UserRole.OWNER, UserRole.MANAGER, UserRole.CHEF)
  findIngredients(@Query() query: PaginationQueryDto) {
    return this.inventoryService.findIngredients(query);
  }

  @Patch('ingredients/:id/stock')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  @ApiMessage('Stock adjusted successfully')
  adjustStock(
    @Param('id') id: string,
    @Body() dto: AdjustStockDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.inventoryService.adjustStock(id, dto, user.id);
  }

  @Get('movements')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  movements(@Query() query: InventoryMovementQueryDto) {
    return this.inventoryService.listMovements(query);
  }

  @Get('alerts/low-stock')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  lowStock() {
    return this.inventoryService.lowStockAlerts();
  }

  @Post('purchase-orders')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  @ApiMessage('Purchase order created')
  createPo(
    @Body() dto: CreatePurchaseOrderDto,
    @CurrentUser() user: { id: string },
  ) {
    return this.inventoryService.createPurchaseOrder(dto, user.id);
  }

  @Post('purchase-orders/from-low-stock')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  createPoFromLowStock(@CurrentUser() user: { id: string }) {
    return this.inventoryService.createPurchaseOrderFromLowStock(user.id);
  }

  @Get('purchase-orders')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  listPos(@Query() query: PaginationQueryDto) {
    return this.inventoryService.listPurchaseOrders(query);
  }

  @Post('purchase-orders/:id/send')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  @ApiMessage('Purchase order sent')
  sendPo(@Param('id') id: string) {
    return this.inventoryService.sendPurchaseOrder(id);
  }

  @Post('purchase-orders/:id/receive')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  @ApiMessage('Purchase order received')
  receivePo(
    @Param('id') id: string,
    @CurrentUser() user: { id: string },
  ) {
    return this.inventoryService.receivePurchaseOrder(id, user.id);
  }
}
