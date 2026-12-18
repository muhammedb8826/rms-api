import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  VersionColumn,
} from 'typeorm';

@Entity('restaurant_records')
export class RestaurantRecord {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ length: 60 }) module: string;
  @Column({ type: 'jsonb' }) fields: Record<string, string>;
  @VersionColumn() revision: number;
  @UpdateDateColumn({ type: 'timestamptz' }) updatedAt: Date;
}
