import {
  Body,
  Controller,
  Get,
  UnauthorizedException,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { identity, CodeDto } from './keycloak';
import { subscription, requireSubscription } from './subscription';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthService } from './auth.service';
import { EnrollPosDto, UnlockPosDto } from './dto/auth.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('pos/enroll')
  @UseGuards(JwtAuthGuard)
  enroll(
    @CurrentUser() user: { id: string; enrolledAt?: number },
    @Body() dto: EnrollPosDto,
  ) {
    if (!user.enrolledAt || Date.now() / 1000 - user.enrolledAt > 300)
      throw new UnauthorizedException('Sign in with Keycloak again to enroll');
    return this.authService.enroll(user.id, dto);
  }

  @Post('pos/unlock')
  unlock(@Body() dto: UnlockPosDto) {
    requireSubscription();
    return this.authService.unlock(dto);
  }

  @Get('identity') identity() {
    return identity();
  }
  @Post('keycloak') signIn(@Body() dto: CodeDto) {
    return this.authService.keycloak(dto);
  }
  @Get('subscription') @UseGuards(AuthGuard('jwt')) status() {
    return subscription();
  }
}
