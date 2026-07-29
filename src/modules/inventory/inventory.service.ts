import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OrderItemStatus, PurchaseOrderStatus } from '../../common/enums';
import { Order } from '../orders/order.entity';
import { Recipe } from '../recipes/recipe.entity';
import {
  AdjustStockDto,
  CreateIngredientDto,
  CreatePurchaseOrderDto,
} from './dto/inventory.dto';
import { Ingredient } from './ingredient.entity';
import { PurchaseOrderItem } from './purchase-order-item.entity';
import { PurchaseOrder } from './purchase-order.entity';

@Injectable()
export class InventoryService {
  constructor(
    @InjectRepository(Ingredient)
    private readonly ingredientsRepo: Repository<Ingredient>,
    @InjectRepository(PurchaseOrder)
    private readonly poRepo: Repository<PurchaseOrder>,
    @InjectRepository(PurchaseOrderItem)
    private readonly poItemsRepo: Repository<PurchaseOrderItem>,
    @InjectRepository(Recipe)
    private readonly recipesRepo: Repository<Recipe>,
  ) {}

  createIngredient(dto: CreateIngredientDto) {
    const ingredient = this.ingredientsRepo.create(dto);
    return this.ingredientsRepo.save(ingredient);
  }

  findIngredients() {
    return this.ingredientsRepo.find({ order: { name: 'ASC' } });
  }

  async findIngredient(id: string) {
    const ingredient = await this.ingredientsRepo.findOne({ where: { id } });
    if (!ingredient) {
      throw new NotFoundException('Ingredient not found');
    }
    return ingredient;
  }

  async adjustStock(id: string, dto: AdjustStockDto) {
    const ingredient = await this.findIngredient(id);
    ingredient.quantityOnHand =
      Number(ingredient.quantityOnHand) + Number(dto.quantityDelta);
    if (dto.unitCost !== undefined) {
      ingredient.unitCost = dto.unitCost;
    }
    return this.ingredientsRepo.save(ingredient);
  }

  async lowStockAlerts() {
    const ingredients = await this.ingredientsRepo.find();
    return ingredients.filter(
      (i) => Number(i.quantityOnHand) <= Number(i.reorderThreshold),
    );
  }

  async createPurchaseOrderFromLowStock(createdById?: string) {
    const low = await this.lowStockAlerts();
    if (!low.length) {
      return { created: false, message: 'No low-stock ingredients' };
    }

    const items = low.map((ingredient) => {
      const quantity =
        Number(ingredient.reorderQuantity) ||
        Number(ingredient.reorderThreshold) ||
        1;
      const unitCost = Number(ingredient.unitCost);
      return this.poItemsRepo.create({
        ingredientId: ingredient.id,
        quantity,
        unitCost,
        lineTotal: quantity * unitCost,
      });
    });

    const po = this.poRepo.create({
      poNumber: `PO-${Date.now()}`,
      status: PurchaseOrderStatus.DRAFT,
      supplierName: low[0].supplierName,
      createdById: createdById ?? null,
      totalCost: items.reduce((sum, i) => sum + Number(i.lineTotal), 0),
      items,
    });

    return this.poRepo.save(po);
  }

  async createPurchaseOrder(dto: CreatePurchaseOrderDto, createdById?: string) {
    const items: PurchaseOrderItem[] = [];
    for (const line of dto.items) {
      const ingredient = await this.findIngredient(line.ingredientId);
      const unitCost = line.unitCost ?? Number(ingredient.unitCost);
      items.push(
        this.poItemsRepo.create({
          ingredientId: ingredient.id,
          quantity: line.quantity,
          unitCost,
          lineTotal: line.quantity * unitCost,
        }),
      );
    }

    const po = this.poRepo.create({
      poNumber: `PO-${Date.now()}`,
      status: PurchaseOrderStatus.DRAFT,
      supplierName: dto.supplierName ?? null,
      createdById: createdById ?? null,
      totalCost: items.reduce((sum, i) => sum + Number(i.lineTotal), 0),
      items,
    });

    return this.poRepo.save(po);
  }

  async sendPurchaseOrder(id: string) {
    const po = await this.poRepo.findOne({
      where: { id },
      relations: ['items'],
    });
    if (!po) throw new NotFoundException('Purchase order not found');
    po.status = PurchaseOrderStatus.SENT;
    return this.poRepo.save(po);
  }

  async receivePurchaseOrder(id: string) {
    const po = await this.poRepo.findOne({
      where: { id },
      relations: ['items', 'items.ingredient'],
    });
    if (!po) throw new NotFoundException('Purchase order not found');

    for (const item of po.items) {
      const ingredient = await this.findIngredient(item.ingredientId);
      ingredient.quantityOnHand =
        Number(ingredient.quantityOnHand) + Number(item.quantity);
      ingredient.unitCost = Number(item.unitCost);
      await this.ingredientsRepo.save(ingredient);
    }

    po.status = PurchaseOrderStatus.RECEIVED;
    return this.poRepo.save(po);
  }

  listPurchaseOrders() {
    return this.poRepo.find({
      relations: ['items', 'items.ingredient'],
      order: { createdAt: 'DESC' },
    });
  }

  async deductForOrder(order: Order) {
    const activeItems = (order.items || []).filter(
      (i) => i.status !== OrderItemStatus.VOIDED,
    );

    for (const line of activeItems) {
      const recipe = await this.recipesRepo.findOne({
        where: { menuItemId: line.menuItemId },
        relations: ['ingredients', 'ingredients.ingredient'],
      });
      if (!recipe) continue;

      for (const ri of recipe.ingredients) {
        const ingredient = await this.findIngredient(ri.ingredientId);
        const used = Number(ri.quantity) * Number(line.quantity);
        ingredient.quantityOnHand = Math.max(
          Number(ingredient.quantityOnHand) - used,
          0,
        );
        await this.ingredientsRepo.save(ingredient);
      }
    }

    const low = await this.lowStockAlerts();
    if (low.length) {
      await this.createPurchaseOrderFromLowStock();
    }
  }
}
