import { IsDateString, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateShiftDto {
  @IsUUID()
  employeeId: string;

  @IsDateString()
  startTime: string;

  @IsDateString()
  endTime: string;

  @IsOptional()
  @IsString()
  roleOverride?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class ClockInDto {
  @IsUUID()
  employeeId: string;
}

export class ClockOutDto {
  @IsUUID()
  attendanceId: string;
}
