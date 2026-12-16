import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CashSessionStatus } from '../../common/enums';
import { User } from '../users/user.entity';

@Entity('cash_sessions')
export class CashSession {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: CashSessionStatus, default: CashSessionStatus.OPEN })
  status: CashSessionStatus;

  @Column()
  openedById: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'openedById' })
  openedBy: User;

  @Column({ nullable: true })
  closedById: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'closedById' })
  closedBy: User | null;

  @Column({ type: 'decimal', precision: 12, scale: 2, default: 0 })
  openingFloat: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true })
  closingCash: number | null;

  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true })
  expectedCash: number | null;

  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true })
  variance: number | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Column({ type: 'timestamptz' })
  openedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  closedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
