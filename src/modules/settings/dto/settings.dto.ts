import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { OrderFlowMode } from '../../../common/enums';

export class UpdateSettingsDto {
  @IsOptional()
  @IsString()
  restaurantName?: string;

  @IsOptional()
  @IsString()
  currency?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  taxRatePercent?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  serviceChargePercent?: number;

  @IsOptional()
  @IsEnum(OrderFlowMode)
  orderFlowMode?: OrderFlowMode;

  @IsOptional()
  @IsString()
  address?: string | null;

  @IsOptional()
  @IsString()
  phone?: string | null;

  @IsOptional()
  @IsString()
  email?: string | null;

  @IsOptional()
  @IsString()
  receiptHeader?: string | null;

  @IsOptional()
  @IsString()
  receiptFooter?: string | null;

  @IsOptional()
  @IsString()
  invoiceTitle?: string;

  @IsOptional()
  @IsString()
  invoiceNotes?: string | null;

  @IsOptional()
  @IsString()
  kotHeader?: string | null;

  @IsOptional()
  @IsString()
  kotFooter?: string | null;

  @IsOptional()
  @IsInt()
  @Min(58)
  @Max(80)
  printPaperWidthMm?: number;

  @IsOptional()
  @IsBoolean()
  printShowLogo?: boolean;

  @IsOptional()
  @IsBoolean()
  printShowTaxBreakdown?: boolean;
}
