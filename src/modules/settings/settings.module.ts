import { RestaurantRecord } from './restaurant-record.entity';
import { WorkspaceController } from './workspace.controller';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RestaurantSettings } from './restaurant-settings.entity';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';

@Module({
  imports: [TypeOrmModule.forFeature([RestaurantSettings, RestaurantRecord])],
  controllers: [SettingsController, WorkspaceController],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
