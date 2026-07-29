import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { UsersService } from './modules/users/users.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.enableCors();

  const config = app.get(ConfigService);
  const usersService = app.get(UsersService);
  await seedAdminFromEnv(config, usersService);
  const port = config.get<number>('PORT', 3000);
  await app.listen(port);
  console.log(`Restaurant API running on http://localhost:${port}`);
}

async function seedAdminFromEnv(
  config: ConfigService,
  usersService: UsersService,
) {
  const email = config.get<string>('ADMIN_EMAIL');
  const password = config.get<string>('ADMIN_PASSWORD');

  if (!email || !password) {
    return;
  }

  await usersService.seedAdmin({
    name: config.get<string>('ADMIN_NAME', 'System Admin'),
    email,
    password,
  });

  console.log(`Admin account ready: ${email}`);
}

void bootstrap();
