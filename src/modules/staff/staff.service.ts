import { RestaurantSettings } from '../settings/restaurant-settings.entity';
import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  forwardRef,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, IsNull, Repository } from 'typeorm';
import { UsersService } from '../users/users.service';
import { Attendance } from './attendance.entity';
import { ClockInDto, ClockOutDto, CreateShiftDto } from './dto/staff.dto';
import { Shift } from './shift.entity';

@Injectable()
export class StaffService {
  constructor(
    @InjectRepository(Shift)
    private readonly shiftsRepo: Repository<Shift>,
    @InjectRepository(Attendance)
    private readonly attendanceRepo: Repository<Attendance>,
    @Inject(forwardRef(() => UsersService))
    private readonly usersService: UsersService,
  ) {}

  async createShift(dto: CreateShiftDto) {
    await this.usersService.findById(dto.employeeId);
    const shift = this.shiftsRepo.create({
      employeeId: dto.employeeId,
      startTime: new Date(dto.startTime),
      endTime: new Date(dto.endTime),
      roleOverride: dto.roleOverride ?? null,
      notes: dto.notes ?? null,
    });
    return this.shiftsRepo.save(shift);
  }

  findShifts(from?: string, to?: string) {
    if (from && to) {
      return this.shiftsRepo.find({
        where: {
          startTime: Between(new Date(from), new Date(to)),
        },
        relations: ['employee'],
        order: { startTime: 'ASC' },
      });
    }
    return this.shiftsRepo.find({
      relations: ['employee'],
      order: { startTime: 'ASC' },
    });
  }

  async clockIn(dto: ClockInDto) {
    const config = await this.attendanceRepo.manager.findOne(
      RestaurantSettings,
      { where: {}, order: { createdAt: 'ASC' } },
    );
    if (
      config?.preferences['staff-config']?.['Enable attendance tracking'] ===
      false
    )
      throw new BadRequestException('Attendance tracking is disabled');
    await this.usersService.findById(dto.employeeId);
    const open = await this.attendanceRepo.findOne({
      where: { employeeId: dto.employeeId, clockOut: IsNull() },
    });
    if (open) {
      throw new BadRequestException('Employee already clocked in');
    }

    const record = this.attendanceRepo.create({
      employeeId: dto.employeeId,
      clockIn: new Date(),
    });
    return this.attendanceRepo.save(record);
  }

  async clockOut(dto: ClockOutDto) {
    const record = await this.attendanceRepo.findOne({
      where: { id: dto.attendanceId },
    });
    if (!record) {
      throw new NotFoundException('Attendance record not found');
    }
    if (record.clockOut) {
      throw new BadRequestException('Already clocked out');
    }

    record.clockOut = new Date();
    const hours =
      (record.clockOut.getTime() - new Date(record.clockIn).getTime()) /
      (1000 * 60 * 60);
    record.hoursWorked = Number(hours.toFixed(2));
    return this.attendanceRepo.save(record);
  }

  findAttendance(employeeId?: string) {
    return this.attendanceRepo.find({
      where: employeeId ? { employeeId } : {},
      relations: ['employee'],
      order: { clockIn: 'DESC' },
    });
  }

  async payrollSummary(from: string, to: string) {
    const records = await this.attendanceRepo.find({
      where: {
        clockIn: Between(new Date(from), new Date(to)),
      },
      relations: ['employee'],
    });

    const byEmployee = new Map<
      string,
      {
        employeeId: string;
        name: string;
        hourlyRate: number;
        hoursWorked: number;
        grossPay: number;
      }
    >();

    for (const record of records) {
      if (!record.hoursWorked) continue;
      const key = record.employeeId;
      const existing = byEmployee.get(key) ?? {
        employeeId: key,
        name: record.employee.name,
        hourlyRate: Number(record.employee.hourlyRate),
        hoursWorked: 0,
        grossPay: 0,
      };
      existing.hoursWorked += Number(record.hoursWorked);
      existing.grossPay = Number(
        (existing.hoursWorked * existing.hourlyRate).toFixed(2),
      );
      byEmployee.set(key, existing);
    }

    return {
      from,
      to,
      employees: Array.from(byEmployee.values()),
      totalGrossPay: Array.from(byEmployee.values()).reduce(
        (sum, e) => sum + e.grossPay,
        0,
      ),
    };
  }
}
