import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiMessage } from '../../common/decorators/api-message.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AuthService } from './auth.service';
import {
  ChangePasswordDto,
  LoginDto,
  EnrollPosDto,
  UnlockPosDto,
} from './dto/auth.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('pos/enroll')
  @UseGuards(JwtAuthGuard)
  enroll(@CurrentUser() user: { id: string }, @Body() dto: EnrollPosDto) {
    return this.authService.enroll(user.id, dto);
  }

  @Post('pos/unlock')
  unlock(@Body() dto: UnlockPosDto) {
    return this.authService.unlock(dto);
  }

  @Post('login')
  @ApiMessage('Login successful')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  @ApiMessage('Password updated successfully')
  changePassword(
    @CurrentUser() user: { id: string },
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(user.id, dto);
  }
}
