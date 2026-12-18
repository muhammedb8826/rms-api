import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { identity, CodeDto } from './keycloak';
import { subscription } from './subscription';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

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
