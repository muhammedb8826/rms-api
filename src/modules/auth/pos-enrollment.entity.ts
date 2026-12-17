import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn } from 'typeorm';
import { User } from '../users/user.entity';

@Entity('pos_enrollments')
export class PosEnrollment {
  @PrimaryColumn('uuid')
  userId: string;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column()
  keyHash: string;

  @Column()
  pinHash: string;

  @Column({ default: 0 })
  failures: number;

  @Column({ type: 'timestamptz' })
  expiresAt: Date;
}
