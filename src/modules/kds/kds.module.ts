import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrdersModule } from '../orders/orders.module';
import { OrderItem } from '../orders/order-item.entity';
import { Order } from '../orders/order.entity';
import { KdsController } from './kds.controller';
import { KdsGateway } from './kds.gateway';
import { KdsService } from './kds.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Order, OrderItem]),
    forwardRef(() => OrdersModule),
  ],
  controllers: [KdsController],
  providers: [KdsService, KdsGateway],
  exports: [KdsService, KdsGateway],
})
export class KdsModule {}
