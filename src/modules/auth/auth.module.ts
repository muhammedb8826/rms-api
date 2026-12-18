import { APP_INTERCEPTOR } from '@nestjs/core';
import { Terminal } from './terminal.entity';
import { TerminalService } from './terminal.service';
import { TerminalController, ApprovalInterceptor } from './terminal.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RestaurantSettings } from '../settings/restaurant-settings.entity';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { PermissionsModule } from '../permissions/permissions.module';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';

@Module({
  imports: [
    TypeOrmModule.forFeature([RestaurantSettings, Terminal]),
    UsersModule,
    PermissionsModule,
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.getOrThrow<string>('JWT_SECRET');
        if (secret.length < 32)
          throw new Error('Set a random JWT_SECRET of at least 32 characters');
        return {
          secret: config.getOrThrow<string>('JWT_SECRET'),
          signOptions: { expiresIn: '12h' },
        };
      },
    }),
  ],
  controllers: [AuthController, TerminalController],
  providers: [
    AuthService,
    JwtStrategy,
    TerminalService,
    { provide: APP_INTERCEPTOR, useClass: ApprovalInterceptor },
  ],
  exports: [AuthService],
})
export class AuthModule {}
