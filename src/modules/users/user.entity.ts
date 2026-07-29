import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserRole } from '../../common/enums';
import { Attendance } from '../staff/attendance.entity';
import { Shift } from '../staff/shift.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({ unique: true })
  email: string;

  @Column()
  passwordHash: string;

  @Column({ type: 'enum', enum: UserRole, default: UserRole.WAITER })
  role: UserRole;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  hourlyRate: number;

  @Column({ default: true })
  isActive: boolean;

  @Column({ default: false })
  canAccessCashDrawer: boolean;

  @Column({ default: false })
  canVoidOrders: boolean;

  @Column({ default: false })
  canViewSensitiveReports: boolean;

  @OneToMany(() => Shift, (shift) => shift.employee)
  shifts: Shift[];

  @OneToMany(() => Attendance, (attendance) => attendance.employee)
  attendanceRecords: Attendance[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
