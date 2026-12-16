import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import {
  OrderItemStatus,
  PurchaseOrderStatus,
  StockMovementType,
} from '../../common/enums';
import {
  normalizeSortOrder,
  paginateRepository,
} from '../../common/utils/pagination.util';
import { Order } from '../orders/order.entity';
import { Recipe } from '../recipes/recipe.entity';
import { SuppliersService } from '../suppliers/suppliers.service';
import {
  AdjustStockDto,
  CreateIngredientDto,
  CreatePurchaseOrderDto,
} from './dto/inventory.dto';
import { Ingredient } from './ingredient.entity';
import { PurchaseOrderItem } from './purchase-order-item.entity';
import { PurchaseOrder } from './purchase-order.entity';
import { StockMovement } from './stock-movement.entity';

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
    @InjectRepository(StockMovement)
    private readonly movementsRepo: Repository<StockMovement>,
    private readonly suppliersService: SuppliersService,
  ) {}

  createIngredient(dto: CreateIngredientDto) {
    const ingredient = this.ingredientsRepo.create(dto);
    return this.ingredientsRepo.save(ingredient);
  }

  findIngredients(query: PaginationQueryDto = {}) {
    const search = query.search?.trim();
    return paginateRepository(this.ingredientsRepo, query, {
      where: search ? { name: ILike(`%${search}%`) } : undefined,
      relations: ['supplier'],
      order: { name: normalizeSortOrder(query.sortOrder || 'ASC') },
    });
  }

  async findIngredient(id: string) {
    const ingredient = await this.ingredientsRepo.findOne({
      where: { id },
      relations: ['supplier'],
    });
    if (!ingredient) {
      throw new NotFoundException('Ingredient not found');
    }
    return ingredient;
  }

  async adjustStock(
    id: string,
    dto: AdjustStockDto,
    createdById?: string,
  ) {
    return this.applyMovement({
      ingredientId: id,
      type: StockMovementType.ADJUSTMENT,
      quantityDelta: dto.quantityDelta,
      unitCost: dto.unitCost,
      notes: dto.notes,
      createdById,
      referenceType: 'manual_adjustment',
    });
  }

  listMovements(query: PaginationQueryDto & { ingredientId?: string } = {}) {
    return paginateRepository(this.movementsRepo, query, {
      where: query.ingredientId
        ? { ingredientId: query.ingredientId }
        : undefined,
      relations: ['ingredient', 'createdBy'],
      order: { createdAt: 'DESC' },
    });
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

    const first = low[0];
    const po = this.poRepo.create({
      poNumber: `PO-${Date.now()}`,
      status: PurchaseOrderStatus.DRAFT,
      supplierName: first.supplierName,
      supplierId: first.supplierId,
      createdById: createdById ?? null,
      totalCost: items.reduce((sum, i) => sum + Number(i.lineTotal), 0),
      items,
    });

    return this.poRepo.save(po);
  }

  async createPurchaseOrder(dto: CreatePurchaseOrderDto, createdById?: string) {
    let supplierName = dto.supplierName ?? null;
    if (dto.supplierId) {
      const supplier = await this.suppliersService.findOne(dto.supplierId);
      supplierName = supplier.name;
    }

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
      supplierName,
      supplierId: dto.supplierId ?? null,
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

  async receivePurchaseOrder(id: string, createdById?: string) {
    const po = await this.poRepo.findOne({
      where: { id },
      relations: ['items', 'items.ingredient'],
    });
    if (!po) throw new NotFoundException('Purchase order not found');

    for (const item of po.items) {
      await this.applyMovement({
        ingredientId: item.ingredientId,
        type: StockMovementType.PURCHASE_RECEIPT,
        quantityDelta: Number(item.quantity),
        unitCost: Number(item.unitCost),
        referenceType: 'purchase_order',
        referenceId: po.id,
        createdById,
        notes: `PO ${po.poNumber}`,
      });
    }

    po.status = PurchaseOrderStatus.RECEIVED;
    return this.poRepo.save(po);
  }

  listPurchaseOrders(query: PaginationQueryDto = {}) {
    return paginateRepository(this.poRepo, query, {
      relations: ['items', 'items.ingredient', 'supplier'],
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
        const used = Number(ri.quantity) * Number(line.quantity);
        await this.applyMovement({
          ingredientId: ri.ingredientId,
          type: StockMovementType.SALE_CONSUMPTION,
          quantityDelta: -used,
          unitCost: Number(ri.ingredient.unitCost),
          referenceType: 'order',
          referenceId: order.id,
          notes: `Order ${order.orderNumber} · ${line.name}`,
        });
      }
    }

    const low = await this.lowStockAlerts();
    if (low.length) {
      await this.createPurchaseOrderFromLowStock();
    }
  }

  private async applyMovement(input: {
    ingredientId: string;
    type: StockMovementType;
    quantityDelta: number;
    unitCost?: number;
    notes?: string | null;
    createdById?: string | null;
    referenceType?: string | null;
    referenceId?: string | null;
  }) {
    const ingredient = await this.findIngredient(input.ingredientId);
    const nextQty = Math.max(
      Number(ingredient.quantityOnHand) + Number(input.quantityDelta),
      0,
    );
    ingredient.quantityOnHand = nextQty;
    if (input.unitCost !== undefined) {
      ingredient.unitCost = input.unitCost;
    }
    await this.ingredientsRepo.save(ingredient);

    await this.movementsRepo.save(
      this.movementsRepo.create({
        ingredientId: ingredient.id,
        type: input.type,
        quantityDelta: input.quantityDelta,
        quantityAfter: nextQty,
        unitCost: input.unitCost ?? Number(ingredient.unitCost),
        notes: input.notes ?? null,
        createdById: input.createdById ?? null,
        referenceType: input.referenceType ?? null,
        referenceId: input.referenceId ?? null,
      }),
    );

    return this.findIngredient(ingredient.id);
  }
}
