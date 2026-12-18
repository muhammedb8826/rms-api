import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { UpdateSettingsDto } from './dto/settings.dto';
import { SettingsService } from './settings.service';

@Controller('settings')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  async get() {
    const settings = await this.settingsService.get();
    const preferences = Object.fromEntries(
      Object.entries(settings.preferences).filter(([key]) =>
        [
          'general',
          'branding',
          'branch',
          'advance',
          'workflow',
          'payments',
          'kitchen-config',
          'staff-config',
          'notifications-config',
          'localization',
          'customer-config',
        ].includes(key),
      ),
    );
    return { ...settings, preferences };
  }

  @Patch()
  @Roles(UserRole.OWNER, UserRole.MANAGER)
  update(@Body() dto: UpdateSettingsDto) {
    return this.settingsService.update(dto);
  }
}
