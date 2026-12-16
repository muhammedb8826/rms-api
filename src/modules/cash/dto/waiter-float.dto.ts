import { IsNumber, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class OpenWaiterFloatDto {
  @IsUUID()
  waiterId: string;

  @IsNumber()
  @Min(0)
  openingFloat: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class CloseWaiterFloatDto {
  @IsNumber()
  @Min(0)
  closingCash: number;

  @IsOptional()
  @IsString()
  notes?: string;
}
