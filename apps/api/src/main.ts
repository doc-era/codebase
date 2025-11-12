import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { setupSwagger } from './swagger';
import { CustomLoggerService } from './shared/logger/custom-logger.service';
import fs from 'node:fs';
import { HttpsOptions } from '@nestjs/common/interfaces/external/https-options.interface';

async function bootstrap() {
  let httpsOptions: HttpsOptions;

  if (process.env.ENABLE_HTTPS === 'true') {
    httpsOptions = {
      key: fs.readFileSync('./certificates/private-key.pem'),
      cert: fs.readFileSync('./certificates/public-certificate.pem'),
    };
  }

  const app = await NestFactory.create(AppModule, {
    httpsOptions,
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: true,
    },
    rawBody: true,
  });

  // Use custom logger
  const logger = await app.resolve(CustomLoggerService);
  logger.setContext('Bootstrap');
  app.useLogger(logger);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  setupSwagger(app);

  const port = process.env.PORT ?? 3001;

  if (process.env.ROUTE_PREFIX) {
    app.setGlobalPrefix(process.env.ROUTE_PREFIX);
  }

  await app.listen(port);

  logger.log(`Application is running on: http://localhost:${port}`);
}

void bootstrap();
