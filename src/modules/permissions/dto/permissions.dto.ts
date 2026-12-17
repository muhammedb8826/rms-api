import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
} from 'class-validator';
import { UserRole } from '../../../common/enums';

export class UpdateRolePermissionsDto {
  @IsArray()
  @IsString({ each: true })
  permissionCodes: string[];
}

export class UpdateUserPermissionsDto {
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  permissionCodes?: string[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsNumber()
  hourlyRate?: number;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;

  @IsOptional()
  @IsString()
  phone?: string | null;

  @IsOptional()
  @IsString()
  avatarUrl?: string | null;

  @IsOptional()
  @IsString()
  address?: string | null;

  @IsOptional()
  @IsDateString()
  hireDate?: string | null;

  @IsOptional()
  @IsString()
  employmentType?: string | null;

  @IsOptional()
  @IsString()
  notes?: string | null;

  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  assignedTableIds?: string[] | null;

  /** @deprecated Prefer permissionCodes */
  @IsOptional()
  @IsBoolean()
  canAccessCashDrawer?: boolean;

  /** @deprecated Prefer permissionCodes */
  @IsOptional()
  @IsBoolean()
  canVoidOrders?: boolean;

  /** @deprecated Prefer permissionCodes */
  @IsOptional()
  @IsBoolean()
  canViewSensitiveReports?: boolean;
}

export class SetPermissionIdsDto {
  @IsArray()
  @IsUUID('4', { each: true })
  permissionIds: string[];
}
