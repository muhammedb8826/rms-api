import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { OrderFlowMode } from '../../common/enums';

@Entity('restaurant_settings')
export class RestaurantSettings {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ default: 'Qenenia Restaurant' })
  restaurantName: string;

  @Column({ default: 'ETB' })
  currency: string;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 15 })
  taxRatePercent: number;

  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0 })
  serviceChargePercent: number;

  @Column({
    type: 'enum',
    enum: OrderFlowMode,
    default: OrderFlowMode.STANDARD,
  })
  orderFlowMode: OrderFlowMode;

  @Column({ type: 'varchar', nullable: true })
  address: string | null;

  @Column({ type: 'varchar', nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', nullable: true })
  email: string | null;

  @Column({ type: 'varchar', nullable: true })
  receiptHeader: string | null;

  @Column({ type: 'varchar', nullable: true })
  receiptFooter: string | null;

  @Column({ default: 'Tax Invoice' })
  invoiceTitle: string;

  @Column({ type: 'text', nullable: true })
  invoiceNotes: string | null;

  @Column({ type: 'varchar', nullable: true })
  kotHeader: string | null;

  @Column({ type: 'varchar', nullable: true })
  kotFooter: string | null;

  @Column({ type: 'int', default: 80 })
  printPaperWidthMm: number;

  @Column({ default: true })
  printShowLogo: boolean;

  @Column({ default: true })
  printShowTaxBreakdown: boolean;

  @Column({ type: 'jsonb', default: {} })
  preferences: Record<string, Record<string, string | boolean>>;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
