import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { IsEnum } from 'class-validator';
import { Roles } from '../../common/decorators/roles.decorator';
import { OrderItemStatus, PrepStation, UserRole } from '../../common/enums';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { KdsService } from './kds.service';

class UpdateTicketItemDto {
  @IsEnum(OrderItemStatus)
  status: OrderItemStatus;
}

@Controller('kds')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(
  UserRole.OWNER,
  UserRole.MANAGER,
  UserRole.CHEF,
  UserRole.BARISTA,
  UserRole.WAITER,
)
export class KdsController {
  constructor(private readonly kdsService: KdsService) {}

  @Get('tickets')
  getTickets(@Query('station') station?: PrepStation) {
    return this.kdsService.getTickets(station);
  }

  @Patch('items/:itemId')
  updateItem(
    @Param('itemId') itemId: string,
    @Body() dto: UpdateTicketItemDto,
  ) {
    return this.kdsService.updateItemStatus(itemId, dto.status);
  }
}
