import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ClockInDto, ClockOutDto, CreateShiftDto } from './dto/staff.dto';
import { StaffService } from './staff.service';

@Controller('staff')
@UseGuards(JwtAuthGuard, RolesGuard)
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @Post('shifts')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  createShift(@Body() dto: CreateShiftDto) {
    return this.staffService.createShift(dto);
  }

  @Get('shifts')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  findShifts(@Query('from') from?: string, @Query('to') to?: string) {
    return this.staffService.findShifts(from, to);
  }

  @Post('attendance/clock-in')
  clockIn(@Body() dto: ClockInDto) {
    return this.staffService.clockIn(dto);
  }

  @Post('attendance/clock-out')
  clockOut(@Body() dto: ClockOutDto) {
    return this.staffService.clockOut(dto);
  }

  @Get('attendance')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  findAttendance(@Query('employeeId') employeeId?: string) {
    return this.staffService.findAttendance(employeeId);
  }

  @Get('payroll')
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  payroll(@Query('from') from: string, @Query('to') to: string) {
    return this.staffService.payrollSummary(from, to);
  }
}
