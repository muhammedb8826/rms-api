import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Customer } from '../../modules/customers/customer.entity';
import { Ingredient } from '../../modules/inventory/ingredient.entity';
import { MenuCategory } from '../../modules/menu/menu-category.entity';
import { MenuItem } from '../../modules/menu/menu-item.entity';
import { RecipeIngredient } from '../../modules/recipes/recipe-ingredient.entity';
import { Recipe } from '../../modules/recipes/recipe.entity';
import { RestaurantSettings } from '../../modules/settings/restaurant-settings.entity';
import { Supplier } from '../../modules/suppliers/supplier.entity';
import { RestaurantTable } from '../../modules/tables/table.entity';
import { User } from '../../modules/users/user.entity';
import { UsersModule } from '../../modules/users/users.module';
import { SeedService } from './seed.service';

@Module({
  imports: [
    UsersModule,
    TypeOrmModule.forFeature([
      User,
      MenuCategory,
      MenuItem,
      RestaurantTable,
      Ingredient,
      Recipe,
      RecipeIngredient,
      Supplier,
      RestaurantSettings,
      Customer,
    ]),
  ],
  providers: [SeedService],
  exports: [SeedService],
})
export class SeedModule {}
