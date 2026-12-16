import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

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

  @Column({ type: 'varchar', nullable: true })
  receiptFooter: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
