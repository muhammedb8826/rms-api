import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ReservationStatus } from '../../common/enums';
import { Customer } from '../customers/customer.entity';
import { RestaurantTable } from '../tables/table.entity';

@Entity('reservations')
export class Reservation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ nullable: true })
  customerId: string | null;

  @ManyToOne(() => Customer, (customer) => customer.reservations, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'customerId' })
  customer: Customer | null;

  @Column({ nullable: true })
  tableId: string | null;

  @ManyToOne(() => RestaurantTable, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'tableId' })
  table: RestaurantTable | null;

  @Column()
  guestName: string;

  @Column({ type: 'varchar', nullable: true })
  guestPhone: string | null;

  @Column({ type: 'int', default: 2 })
  partySize: number;

  @Column({ type: 'timestamptz' })
  reservedAt: Date;

  @Column({
    type: 'enum',
    enum: ReservationStatus,
    default: ReservationStatus.BOOKED,
  })
  status: ReservationStatus;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
