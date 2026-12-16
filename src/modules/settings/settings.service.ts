import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OrderFlowMode } from '../../common/enums';
import { UpdateSettingsDto } from './dto/settings.dto';
import { RestaurantSettings } from './restaurant-settings.entity';

@Injectable()
export class SettingsService {
  constructor(
    @InjectRepository(RestaurantSettings)
    private readonly settingsRepo: Repository<RestaurantSettings>,
  ) {}

  async get() {
    const existing = await this.settingsRepo.find({
      order: { createdAt: 'ASC' },
      take: 1,
    });
    if (existing[0]) {
      return existing[0];
    }

    return this.settingsRepo.save(
      this.settingsRepo.create({
        restaurantName: 'Qenenia Restaurant',
        currency: 'ETB',
        taxRatePercent: 15,
        serviceChargePercent: 0,
        orderFlowMode: OrderFlowMode.STANDARD,
        receiptFooter: null,
      }),
    );
  }

  async getOrderFlowMode() {
    const settings = await this.get();
    return settings.orderFlowMode ?? OrderFlowMode.STANDARD;
  }

  async isWaiterFloatFlow() {
    return (await this.getOrderFlowMode()) === OrderFlowMode.WAITER_FLOAT;
  }

  async update(dto: UpdateSettingsDto) {
    const settings = await this.get();
    Object.assign(settings, dto);
    return this.settingsRepo.save(settings);
  }
}
