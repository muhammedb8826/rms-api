import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../common/enums';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { AnalyticsService } from './analytics.service';

@Controller('analytics')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.OWNER, UserRole.MANAGER)
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Get('overview')
  overview(@CurrentUser() user: { canViewSensitiveReports: boolean }) {
    return this.analyticsService.overview(user);
  }

  @Get('dashboard')
  dashboard(
    @Query('from') from: string,
    @Query('to') to: string,
    @CurrentUser() user: { canViewSensitiveReports: boolean },
  ) {
    const start =
      from || new Date(new Date().setHours(0, 0, 0, 0)).toISOString();
    const end = to || new Date().toISOString();
    return this.analyticsService.dashboard(start, end, user);
  }
}
