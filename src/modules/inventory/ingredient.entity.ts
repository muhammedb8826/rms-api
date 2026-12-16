import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { RecipeIngredient } from '../recipes/recipe-ingredient.entity';
import { Supplier } from '../suppliers/supplier.entity';
import { PurchaseOrderItem } from './purchase-order-item.entity';
import { StockMovement } from './stock-movement.entity';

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

  @Column({ nullable: true })
  supplierId: string | null;

  @ManyToOne(() => Supplier, (supplier) => supplier.ingredients, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'supplierId' })
  supplier: Supplier | null;

  @OneToMany(() => RecipeIngredient, (ri) => ri.ingredient)
  recipeLinks: RecipeIngredient[];

  @OneToMany(() => PurchaseOrderItem, (item) => item.ingredient)
  purchaseOrderItems: PurchaseOrderItem[];

  @OneToMany(() => StockMovement, (movement) => movement.ingredient)
  movements: StockMovement[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
