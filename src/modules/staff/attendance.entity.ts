import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../users/user.entity';

@Entity('attendance')
export class Attendance {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  employeeId: string;

  @ManyToOne(() => User, (user) => user.attendanceRecords, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'employeeId' })
  employee: User;

  @Column({ type: 'timestamptz' })
  clockIn: Date;

  @Column({ type: 'timestamptz', nullable: true })
  clockOut: Date | null;

  @Column({ type: 'decimal', precision: 8, scale: 2, nullable: true })
  hoursWorked: number | null;

  @CreateDateColumn()
  createdAt: Date;
}
