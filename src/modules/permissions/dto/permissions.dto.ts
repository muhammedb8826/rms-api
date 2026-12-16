import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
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
