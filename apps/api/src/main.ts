import 'dotenv/config';
// Sentry first: it has to patch modules before they are loaded
import './instrument';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { validationExceptionFactory } from './shared/i18n/validation-exception.factory';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { isSwaggerEnabled, setupSwagger } from './swagger';
import { buildHelmetOptions } from './shared/http/helmet-options';
import { getCorsOrigin } from './shared/cors/get-cors-origin';
import fs from 'node:fs';
import { HttpsOptions } from '@nestjs/common/interfaces/external/https-options.interface';
import { Logger } from 'nestjs-pino';
import { NestExpressApplication } from '@nestjs/platform-express';
import { parseTrustProxy } from './shared/http/trust-proxy';
import { getJwtSecret } from './shared/auth/jwt-config';

async function bootstrap() {
  // Fail fast: never boot with a missing JWT signing secret
  getJwtSecret();

  let httpsOptions: HttpsOptions;

  if (process.env.ENABLE_HTTPS === 'true') {
    httpsOptions = {
      key: fs.readFileSync('./certificates/private-key.pem'),
      cert: fs.readFileSync('./certificates/public-certificate.pem'),
    };
  }

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    httpsOptions,
    bufferLogs: true,
    cors: {
      origin: getCorsOrigin(process.env.CORS_ALLOWED_ORIGINS, {
        nodeEnv: process.env.NODE_ENV,
        frontendUrl: process.env.FRONTEND_URL,
      }),
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
      credentials: true,
    },
    rawBody: true,
  });

  app.useLogger(app.get(Logger));

  // Behind the ALB: take the client IP from the hop it appends to
  // X-Forwarded-For (used by the rate limiter and req.ip)
  app.set('trust proxy', parseTrustProxy(process.env.TRUST_PROXY));
  app.disable('x-powered-by');
  app.use(helmet(buildHelmetOptions({ swaggerEnabled: isSwaggerEnabled() })));
  // Session (de_at / de_admin_at) and CSRF (de_csrf) cookies
  app.use(cookieParser());

  // // Use custom logger
  const logger = app.get(Logger);
  // logger.setContext('Bootstrap');
  // app.useLogger(logger);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: validationExceptionFactory,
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
