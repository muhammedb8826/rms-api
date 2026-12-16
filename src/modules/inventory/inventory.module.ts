import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Recipe } from '../recipes/recipe.entity';
import { SuppliersModule } from '../suppliers/suppliers.module';
import { Ingredient } from './ingredient.entity';
import { InventoryController } from './inventory.controller';
import { InventoryService } from './inventory.service';
import { PurchaseOrderItem } from './purchase-order-item.entity';
import { PurchaseOrder } from './purchase-order.entity';
import { StockMovement } from './stock-movement.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Ingredient,
      PurchaseOrder,
      PurchaseOrderItem,
      Recipe,
      StockMovement,
    ]),
    SuppliersModule,
  ],
  controllers: [InventoryController],
  providers: [InventoryService],
  exports: [InventoryService],
})
export class InventoryModule {}