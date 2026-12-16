import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OrderFlowMode, UserRole } from '../../common/enums';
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
import { UsersService } from '../../modules/users/users.service';
import {
  seedCategories,
  seedCustomers,
  seedIngredients,
  seedMenuItems,
  seedRecipes,
  seedStaff,
  seedSuppliers,
  seedTables,
} from './seed.data';

@Injectable()
export class SeedService {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly usersService: UsersService,
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    @InjectRepository(MenuCategory)
    private readonly categoriesRepo: Repository<MenuCategory>,
    @InjectRepository(MenuItem)
    private readonly menuItemsRepo: Repository<MenuItem>,
    @InjectRepository(RestaurantTable)
    private readonly tablesRepo: Repository<RestaurantTable>,
    @InjectRepository(Ingredient)
    private readonly ingredientsRepo: Repository<Ingredient>,
    @InjectRepository(Recipe)
    private readonly recipesRepo: Repository<Recipe>,
    @InjectRepository(RecipeIngredient)
    private readonly recipeIngredientsRepo: Repository<RecipeIngredient>,
    @InjectRepository(Supplier)
    private readonly suppliersRepo: Repository<Supplier>,
    @InjectRepository(RestaurantSettings)
    private readonly settingsRepo: Repository<RestaurantSettings>,
    @InjectRepository(Customer)
    private readonly customersRepo: Repository<Customer>,
  ) {}

  async run() {
    this.logger.log('Starting database seed...');

    const summary = {
      settings: await this.seedSettings(),
      admin: await this.seedAdmin(),
      staff: await this.seedStaffUsers(),
      suppliers: await this.seedSupplierList(),
      categories: await this.seedMenuCategories(),
      menuItems: await this.seedMenu(),
      tables: await this.seedRestaurantTables(),
      ingredients: await this.seedInventory(),
      recipes: await this.seedRecipeBook(),
      customers: await this.seedCustomerList(),
    };

    this.logger.log('Database seed completed');
    return summary;
  }

  private async seedSettings() {
    const existing = await this.settingsRepo.find({ take: 1 });
    if (existing[0]) {
      return { created: 0, skipped: 1 };
    }
    await this.settingsRepo.save(
      this.settingsRepo.create({
        restaurantName: 'Qenenia Restaurant',
        currency: 'ETB',
        taxRatePercent: 15,
        serviceChargePercent: 0,
        orderFlowMode: OrderFlowMode.STANDARD,
        receiptFooter: 'Thank you for dining with us',
      }),
    );
    return { created: 1, skipped: 0 };
  }

  private async seedAdmin() {
    const email = this.config.get<string>('ADMIN_EMAIL');
    const password = this.config.get<string>('ADMIN_PASSWORD');
    const name = this.config.get<string>('ADMIN_NAME', 'System Admin');

    if (!email || !password) {
      this.logger.warn(
        'Skipping admin seed: ADMIN_EMAIL / ADMIN_PASSWORD not set',
      );
      return { created: 0, skipped: 1 };
    }

    const result = await this.usersService.upsertAdmin({
      name,
      email,
      password,
    });

    return {
      created: result.created ? 1 : 0,
      skipped: result.created ? 0 : 1,
    };
  }

  private async seedStaffUsers() {
    let created = 0;
    let skipped = 0;

    for (const staff of seedStaff) {
      const existing = await this.usersRepo.findOne({
        where: { email: staff.email },
      });
      if (existing) {
        skipped += 1;
        continue;
      }

      await this.usersService.createStaff({
        name: staff.name,
        email: staff.email,
        password: staff.password,
        role: staff.role as UserRole,
        hourlyRate: staff.hourlyRate,
      });
      created += 1;
    }

    return { created, skipped };
  }

  private async seedSupplierList() {
    let created = 0;
    let skipped = 0;

    for (const supplier of seedSuppliers) {
      const existing = await this.suppliersRepo.findOne({
        where: { name: supplier.name },
      });
      if (existing) {
        skipped += 1;
        continue;
      }
      await this.suppliersRepo.save(this.suppliersRepo.create(supplier));
      created += 1;
    }

    return { created, skipped };
  }

  private async seedMenuCategories() {
    let created = 0;
    let skipped = 0;

    for (const category of seedCategories) {
      const existing = await this.categoriesRepo.findOne({
        where: { name: category.name },
      });
      if (existing) {
        skipped += 1;
        continue;
      }

      await this.categoriesRepo.save(
        this.categoriesRepo.create({
          name: category.name,
          sortOrder: category.sortOrder,
          isActive: true,
        }),
      );
      created += 1;
    }

    return { created, skipped };
  }

  private async seedMenu() {
    let created = 0;
    let skipped = 0;

    for (const item of seedMenuItems) {
      const existing = await this.menuItemsRepo.findOne({
        where: { name: item.name },
      });
      if (existing) {
        if (!existing.imageUrl && item.imageUrl) {
          existing.imageUrl = item.imageUrl;
          await this.menuItemsRepo.save(existing);
        }
        skipped += 1;
        continue;
      }

      const category = await this.categoriesRepo.findOne({
        where: { name: item.categoryName },
      });
      if (!category) {
        this.logger.warn(
          `Skipping menu item "${item.name}": category "${item.categoryName}" not found`,
        );
        skipped += 1;
        continue;
      }

      await this.menuItemsRepo.save(
        this.menuItemsRepo.create({
          name: item.name,
          description: item.description,
          imageUrl: item.imageUrl,
          price: item.price,
          prepStation: item.prepStation,
          prepTimeMinutes: item.prepTimeMinutes,
          isAvailable: true,
          categoryId: category.id,
        }),
      );
      created += 1;
    }

    return { created, skipped };
  }

  private async seedRestaurantTables() {
    let created = 0;
    let skipped = 0;

    for (const table of seedTables) {
      const existing = await this.tablesRepo.findOne({
        where: { name: table.name },
      });
      if (existing) {
        skipped += 1;
        continue;
      }

      await this.tablesRepo.save(this.tablesRepo.create({ ...table }));
      created += 1;
    }

    return { created, skipped };
  }

  private async seedInventory() {
    let created = 0;
    let skipped = 0;

    for (const ingredient of seedIngredients) {
      const existing = await this.ingredientsRepo.findOne({
        where: { name: ingredient.name },
      });
      if (existing) {
        skipped += 1;
        continue;
      }

      const supplier = await this.suppliersRepo.findOne({
        where: { name: ingredient.supplierName },
      });

      await this.ingredientsRepo.save(
        this.ingredientsRepo.create({
          ...ingredient,
          supplierId: supplier?.id ?? null,
        }),
      );
      created += 1;
    }

    return { created, skipped };
  }

  private async seedRecipeBook() {
    let created = 0;
    let skipped = 0;

    for (const recipeSeed of seedRecipes) {
      const menuItem = await this.menuItemsRepo.findOne({
        where: { name: recipeSeed.menuItemName },
      });
      if (!menuItem) {
        this.logger.warn(
          `Skipping recipe for "${recipeSeed.menuItemName}": menu item not found`,
        );
        skipped += 1;
        continue;
      }

      const existing = await this.recipesRepo.findOne({
        where: { menuItemId: menuItem.id },
      });
      if (existing) {
        skipped += 1;
        continue;
      }

      const ingredients: RecipeIngredient[] = [];
      for (const line of recipeSeed.ingredients) {
        const ingredient = await this.ingredientsRepo.findOne({
          where: { name: line.ingredientName },
        });
        if (!ingredient) {
          this.logger.warn(
            `Skipping ingredient "${line.ingredientName}" for recipe "${recipeSeed.menuItemName}"`,
          );
          continue;
        }

        ingredients.push(
          this.recipeIngredientsRepo.create({
            ingredientId: ingredient.id,
            quantity: line.quantity,
          }),
        );
      }

      if (!ingredients.length) {
        skipped += 1;
        continue;
      }

      await this.recipesRepo.save(
        this.recipesRepo.create({
          menuItemId: menuItem.id,
          instructions: recipeSeed.instructions,
          portionYield: 1,
          ingredients,
        }),
      );
      created += 1;
    }

    return { created, skipped };
  }

  private async seedCustomerList() {
    let created = 0;
    let skipped = 0;

    for (const customer of seedCustomers) {
      const existing = await this.customersRepo.findOne({
        where: { phone: customer.phone },
      });
      if (existing) {
        skipped += 1;
        continue;
      }
      await this.customersRepo.save(this.customersRepo.create(customer));
      created += 1;
    }

    return { created, skipped };
  }
}
