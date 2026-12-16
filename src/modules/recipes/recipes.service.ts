import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { paginateRepository } from '../../common/utils/pagination.util';
import { MenuItem } from '../menu/menu-item.entity';
import { CreateRecipeDto, UpdateRecipeDto } from './dto/recipe.dto';
import { RecipeIngredient } from './recipe-ingredient.entity';
import { Recipe } from './recipe.entity';

@Injectable()
export class RecipesService {
  constructor(
    @InjectRepository(Recipe)
    private readonly recipesRepo: Repository<Recipe>,
    @InjectRepository(RecipeIngredient)
    private readonly recipeIngredientsRepo: Repository<RecipeIngredient>,
    @InjectRepository(MenuItem)
    private readonly menuItemsRepo: Repository<MenuItem>,
  ) {}

  async create(dto: CreateRecipeDto) {
    const menuItem = await this.menuItemsRepo.findOne({
      where: { id: dto.menuItemId },
    });
    if (!menuItem) {
      throw new NotFoundException('Menu item not found');
    }

    const existing = await this.recipesRepo.findOne({
      where: { menuItemId: dto.menuItemId },
    });
    if (existing) {
      throw new ConflictException('Recipe already exists for this menu item');
    }

    const recipe = this.recipesRepo.create({
      menuItemId: dto.menuItemId,
      instructions: dto.instructions ?? null,
      portionYield: dto.portionYield ?? 1,
      ingredients: dto.ingredients.map((i) =>
        this.recipeIngredientsRepo.create(i),
      ),
    });

    return this.recipesRepo.save(recipe);
  }

  findAll(query: PaginationQueryDto = {}) {
    return paginateRepository(this.recipesRepo, query, {
      relations: ['menuItem', 'ingredients', 'ingredients.ingredient'],
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string) {
    const recipe = await this.recipesRepo.findOne({
      where: { id },
      relations: ['menuItem', 'ingredients', 'ingredients.ingredient'],
    });
    if (!recipe) {
      throw new NotFoundException('Recipe not found');
    }
    return recipe;
  }

  async update(id: string, dto: UpdateRecipeDto) {
    const recipe = await this.findOne(id);
    if (dto.instructions !== undefined) {
      recipe.instructions = dto.instructions;
    }
    if (dto.portionYield !== undefined) {
      recipe.portionYield = dto.portionYield;
    }
    if (dto.ingredients) {
      await this.recipeIngredientsRepo.delete({ recipeId: id });
      recipe.ingredients = dto.ingredients.map((i) =>
        this.recipeIngredientsRepo.create({
          recipeId: id,
          ingredientId: i.ingredientId,
          quantity: i.quantity,
        }),
      );
      await this.recipeIngredientsRepo.save(recipe.ingredients);
    }
    await this.recipesRepo.save(recipe);
    return this.findOne(id);
  }

  async costing(id: string) {
    const recipe = await this.findOne(id);
    const foodCost = recipe.ingredients.reduce((sum, ri) => {
      return sum + Number(ri.quantity) * Number(ri.ingredient.unitCost);
    }, 0);
    const menuPrice = Number(recipe.menuItem.price);
    const foodCostPercent =
      menuPrice > 0 ? Number(((foodCost / menuPrice) * 100).toFixed(2)) : 0;

    return {
      recipeId: recipe.id,
      menuItem: recipe.menuItem.name,
      imageUrl: recipe.menuItem.imageUrl,
      menuPrice,
      foodCost: Number(foodCost.toFixed(4)),
      foodCostPercent,
      ingredients: recipe.ingredients.map((ri) => ({
        name: ri.ingredient.name,
        quantity: Number(ri.quantity),
        unit: ri.ingredient.unit,
        unitCost: Number(ri.ingredient.unitCost),
        lineCost: Number(
          (Number(ri.quantity) * Number(ri.ingredient.unitCost)).toFixed(4),
        ),
      })),
    };
  }
}
