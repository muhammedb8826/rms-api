import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { TableStatus } from '../../common/enums';
import { Order } from '../orders/order.entity';

@Entity('restaurant_tables')
export class RestaurantTable {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ type: 'int' })
  capacity: number;

  @Column({ type: 'enum', enum: TableStatus, default: TableStatus.AVAILABLE })
  status: TableStatus;

  @Column({ type: 'float', default: 0 })
  floorX: number;

  @Column({ type: 'float', default: 0 })
  floorY: number;

  @Column({ type: 'float', default: 80 })
  floorWidth: number;

  @Column({ type: 'float', default: 80 })
  floorHeight: number;

  @Column({ type: 'int', default: 1 })
  floorSection: number;

  @OneToMany(() => Order, (order) => order.table)
  orders: Order[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
