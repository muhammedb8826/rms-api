import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { RecipeIngredient } from '../recipes/recipe-ingredient.entity';
import { PurchaseOrderItem } from './purchase-order-item.entity';

@Entity('ingredients')
export class Ingredient {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  name: string;

  @Column()
  unit: string;

  @Column({ type: 'decimal', precision: 12, scale: 3, default: 0 })
  quantityOnHand: number;

  @Column({ type: 'decimal', precision: 12, scale: 3, default: 0 })
  reorderThreshold: number;

  @Column({ type: 'decimal', precision: 12, scale: 3, default: 0 })
  reorderQuantity: number;

  @Column({ type: 'decimal', precision: 10, scale: 4, default: 0 })
  unitCost: number;

  @Column({ type: 'varchar', nullable: true })
  supplierName: string | null;

  @OneToMany(() => RecipeIngredient, (ri) => ri.ingredient)
  recipeLinks: RecipeIngredient[];

  @OneToMany(() => PurchaseOrderItem, (item) => item.ingredient)
  purchaseOrderItems: PurchaseOrderItem[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
