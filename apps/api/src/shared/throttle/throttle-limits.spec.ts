import { Controller, Get, INestApplication, Post } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import {
  SkipThrottle,
  Throttle,
  ThrottlerGuard,
  ThrottlerModule,
} from '@nestjs/throttler';
import request from 'supertest';
import { buildThrottlerOptions, LOGIN_THROTTLE } from './throttle-limits';
import { HealthController } from '../../health.controller';
import { StripeWebhookController } from '../../modules/organizations/modules/stripe/controllers/webhook.controller';
import { ScheduledJobsController } from '../../modules/scheduled-jobs/scheduled-jobs.controller';
import { LoginController as UserLoginController } from '../../modules/users/modules/auth/controllers/login.controller';
import { LoginController as AdminLoginController } from '../../modules/admin/modules/auth/controllers/login.controller';
import { ForgotPasswordController } from '../../modules/users/modules/auth/controllers/forgot-password.controller';
import { ResendVerificationController } from '../../modules/users/modules/auth/controllers/resend-verification.controller';
import { VerifySigningCodeController } from '../../modules/organizations/modules/document-signer/controllers/verify-signing-code.controller';
import { VerifyDownloadCodeController } from '../../modules/organizations/modules/document-signer/controllers/verify-download-code.controller';
import { GenerateQRCodeController } from '../../modules/biometric-verification/controllers/generate-qr-code.controller';

@Controller('t')
class FakeController {
  @Post('login')
  @Throttle(LOGIN_THROTTLE)
  login() {
    return { ok: true };
  }

  @Get('open')
  open() {
    return { ok: true };
  }

  @SkipThrottle()
  @Post('webhook')
  webhook() {
    return { ok: true };
  }
}

// Real HTTP round-trips; leave headroom when the machine is busy
jest.setTimeout(60_000);

describe('rate limiting', () => {
  let app: INestApplication;
  let server: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 8 }]),
      ],
      controllers: [FakeController],
      providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
    }).compile();

    const expressApp =
      moduleRef.createNestApplication<NestExpressApplication>();
    expressApp.set('trust proxy', 1);
    app = expressApp;
    await app.listen(0, '127.0.0.1');
    server = await app.getUrl();
  });

  afterAll(async () => {
    await app.close();
  });

  it('blocks a login route after 5 attempts from the same client IP', async () => {
    const ip = '203.0.113.10';

    for (let i = 0; i < 5; i++) {
      await request(server)
        .post('/t/login')
        .set('X-Forwarded-For', ip)
        .expect(201);
    }

    await request(server)
      .post('/t/login')
      .set('X-Forwarded-For', ip)
      .expect(429);

    // Another client behind the ALB is not affected
    await request(server)
      .post('/t/login')
      .set('X-Forwarded-For', '203.0.113.11')
      .expect(201);
  });

  it('keys on the address the ALB appended, not a spoofed left-most one', async () => {
    for (let i = 0; i < 5; i++) {
      await request(server)
        .post('/t/login')
        .set('X-Forwarded-For', `10.9.9.${i}, 198.51.100.7`)
        .expect(201);
    }

    await request(server)
      .post('/t/login')
      .set('X-Forwarded-For', '10.9.9.99, 198.51.100.7')
      .expect(429);
  });

  it('applies the global default to undecorated routes', async () => {
    const ip = '203.0.113.20';

    for (let i = 0; i < 8; i++) {
      await request(server)
        .get('/t/open')
        .set('X-Forwarded-For', ip)
        .expect(200);
    }

    await request(server).get('/t/open').set('X-Forwarded-For', ip).expect(429);
  });

  it('never throttles @SkipThrottle routes', async () => {
    for (let i = 0; i < 12; i++) {
      await request(server)
        .post('/t/webhook')
        .set('X-Forwarded-For', '203.0.113.30')
        .expect(201);
    }
  });
});

describe('throttle wiring on real controllers', () => {
  const reflector = new Reflector();

  it('skips webhook, health and cron controllers', () => {
    for (const controller of [
      StripeWebhookController,
      HealthController,
      ScheduledJobsController,
    ]) {
      expect(reflector.get('THROTTLER:SKIPdefault', controller)).toBe(true);
    }
  });

  it.each([
    [UserLoginController, 'login', 5],
    [AdminLoginController, 'login', 5],
    [ForgotPasswordController, 'forgotPassword', 5],
    [ResendVerificationController, 'resendVerification', 5],
    [VerifySigningCodeController, 'handle', 5],
    [VerifyDownloadCodeController, 'handle', 5],
    [GenerateQRCodeController, 'handle', 10],
  ])('%p.%s has a strict limit', (controller: any, method, limit) => {
    expect(
      reflector.get('THROTTLER:LIMITdefault', controller.prototype[method]),
    ).toBe(limit);
  });

  it('uses a generous global default', () => {
    const [options] = buildThrottlerOptions() as any[];
    expect(options).toMatchObject({ name: 'default', ttl: 60_000, limit: 300 });
  });
});
