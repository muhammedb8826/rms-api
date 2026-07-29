import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { TableStatus } from '../../../common/enums';

export class CreateTableDto {
  @IsString()
  name: string;

  @IsInt()
  @Min(1)
  capacity: number;

  @IsOptional()
  @IsNumber()
  floorX?: number;

  @IsOptional()
  @IsNumber()
  floorY?: number;

  @IsOptional()
  @IsNumber()
  floorWidth?: number;

  @IsOptional()
  @IsNumber()
  floorHeight?: number;

  @IsOptional()
  @IsInt()
  floorSection?: number;
}

export class UpdateTableStatusDto {
  @IsEnum(TableStatus)
  status: TableStatus;
}

export class UpdateFloorPlanDto {
  @IsOptional()
  @IsNumber()
  floorX?: number;

  @IsOptional()
  @IsNumber()
  floorY?: number;

  @IsOptional()
  @IsNumber()
  floorWidth?: number;

  @IsOptional()
  @IsNumber()
  floorHeight?: number;

  @IsOptional()
  @IsInt()
  floorSection?: number;
}
