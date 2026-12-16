import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Payment } from '../payments/payment.entity';
import { CashSession } from './cash-session.entity';
import { CashController } from './cash.controller';
import { CashService } from './cash.service';
import { WaiterFloatController } from './waiter-float.controller';
import { WaiterFloatSession } from './waiter-float-session.entity';
import { WaiterFloatService } from './waiter-float.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([CashSession, WaiterFloatSession, Payment]),
  ],
  controllers: [CashController, WaiterFloatController],
  providers: [CashService, WaiterFloatService],
  exports: [CashService, WaiterFloatService],
})
export class CashModule {}