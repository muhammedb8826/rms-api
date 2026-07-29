import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { SeedService } from '../database/seed/seed.service';

async function run() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  try {
    const seedService = app.get(SeedService);
    const summary = await seedService.run();
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await app.close();
  }
}

void run();
