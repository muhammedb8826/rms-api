import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Payment } from '../payments/payment.entity';
import { CashSession } from './cash-session.entity';
import { CashController } from './cash.controller';
import { CashService } from './cash.service';

@Module({
  imports: [TypeOrmModule.forFeature([CashSession, Payment])],
  controllers: [CashController],
  providers: [CashService],
  exports: [CashService],
})
export class CashModule {}