import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { UserRole } from '../../common/enums';
type Seat = { hash: string; failures: number; role: UserRole; digits: number };
@Entity('pos_terminals')
export class Terminal {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() name: string;
  @Column({ unique: true }) digest: string;
  @Column({ type: 'timestamptz' }) expiresAt: Date;
  @Column({ type: 'jsonb', default: {} }) seats: Record<string, Seat>;
  @Column({ type: 'jsonb', nullable: true }) session: {
    id: string;
    userId: string;
    touched: number;
  } | null;
}
