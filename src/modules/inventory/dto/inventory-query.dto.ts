import { IsOptional, IsUUID } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';

export class InventoryMovementQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID()
  ingredientId?: string;
}
