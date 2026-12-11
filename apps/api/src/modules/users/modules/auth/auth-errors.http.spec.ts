import { INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TestingModule } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import * as bcrypt from 'bcrypt';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../../tests/mocks/email.mockModule';
import { createUser } from '../../../../../tests/factories/user.factory';
import { createAppValidationPipe } from '../../../../shared/i18n/validation-exception.factory';
import { AllExceptionsFilter } from '../../../../shared/filters/all-exceptions.filter';
import { I18nService } from '../../../../shared/i18n/i18n.service';
import { HttpThrottlerGuard } from '../../../../shared/throttle/http-throttler.guard';
import { buildThrottlerOptions } from '../../../../shared/throttle/throttle-limits';
import { GenerateRandomTokenUseCase } from '../../../../shared/useCases/generate-random-token.useCase';
import { LoginController } from './controllers/login.controller';
import { LogoutController } from './controllers/logout.controller';
import { RegisterController } from './controllers/register.controller';
import { ForgotPasswordController } from './controllers/forgot-password.controller';
import { ValidateTokenController } from './controllers/validate-token.controller';
import { JwtStrategy } from './strategies/jwt.strategy';
import { LoginUseCase } from './useCases/login.useCase';
import { RegisterUseCase } from './useCases/register.useCase';
import { ForgotPasswordUseCase } from './useCases/forgot-password.useCase';
import { ValidateTokenUseCase } from './useCases/validate-token.useCase';

jest.setTimeout(60_000);

describe('Auth errors (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [
        MockEmailModule,
        ThrottlerModule.forRoot(buildThrottlerOptions()),
      ],
      controllers: [
        LoginController,
        LogoutController,
        RegisterController,
        ForgotPasswordController,
        ValidateTokenController,
      ],
      providers: [
        LoginUseCase,
        ForgotPasswordUseCase,
        ValidateTokenUseCase,
        GenerateRandomTokenUseCase,
        JwtStrategy,
        { provide: RegisterUseCase, useValue: { execute: jest.fn() } },
        { provide: APP_GUARD, useClass: HttpThrottlerGuard },
      ],
    }).compile();
    app = module.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(createAppValidationPipe());
    app.useGlobalFilters(
      new AllExceptionsFilter(
        { log: jest.fn() } as any,
        { memberId: jest.fn() } as any,
        module.get(I18nService),
      ),
    );
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await module.close();
  });

  const post = (path: string, body: object, language?: string) => {
    const req = request(app.getHttpServer()).post(path);
    if (language) req.set('Accept-Language', language);
    return req.send(body);
  };

  it('tells an unconfirmed user to confirm the e-mail, with a code the web can match', async () => {
    const user = await createUser({
      data: {
        emailVerifiedAt: null,
        password: await bcrypt.hash('Senha@12345', 4),
      },
    });

    const en = await post(
      '/auth/login',
      { email: user.email, password: 'Senha@12345' },
      'en',
    );
    expect(en.status).toBe(400);
    expect(en.body.code).toBe('errors.auth.emailNotConfirmed');
    expect(en.body.message).toBe(
      'Please confirm your email before signing in.',
    );

    const pt = await post('/auth/login', {
      email: user.email,
      password: 'Senha@12345',
    });
    expect(pt.status).toBe(400);
    expect(pt.body.code).toBe('errors.auth.emailNotConfirmed');
    expect(pt.body.message).toBe(
      'Por favor, confirme seu email antes de fazer login',
    );
  });

  it('answers a wrong password in both languages with the same status', async () => {
    const user = await createUser({
      data: { password: await bcrypt.hash('Senha@12345', 4) },
    });
    const en = await post(
      '/auth/login',
      { email: user.email, password: 'errada' },
      'en',
    );
    expect(en.status).toBe(401);
    expect(en.body.code).toBe('errors.auth.invalidCredentials');
    expect(en.body.message).toBe('Invalid email or password.');
    const pt = await post('/auth/login', {
      email: user.email,
      password: 'errada',
    });
    expect(pt.status).toBe(401);
    expect(pt.body.message).toBe('Email ou senha inválidos');
  });

  it('translates register DTO errors', async () => {
    const en = await post(
      '/auth/register',
      { email: 'nope', password: 'Senha@12345', firstName: 'A', lastName: 'B' },
      'en',
    );
    expect(en.status).toBe(400);
    expect(en.body.message).toBe('Please provide a valid email address');
    expect(en.body.errors).toContain(
      'First name must be at least 2 characters',
    );

    const pt = await post('/auth/register', {
      email: 'nope',
      password: 'Senha@12345',
      firstName: 'A',
      lastName: 'B',
    });
    expect(pt.body.message).toBe(
      'Por favor, forneça um endereço de email válido',
    );
  });

  it('answers an invalid token with 401 (it was a 500)', async () => {
    const forged =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl';
    const en = await post('/auth/validate-token', { token: forged }, 'en');
    expect(en.status).toBe(401);
    expect(en.body.code).toBe('errors.auth.tokenInvalid');
    expect(en.body.message).toBe('Invalid token.');
    const pt = await post('/auth/validate-token', { token: forged });
    expect(pt.status).toBe(401);
    expect(pt.body.message).toBe('Token inválido');
  });

  it('logs out with a message in the request language', async () => {
    const en = await post('/auth/logout', {}, 'en');
    expect(en.status).toBe(200);
    expect(en.body.message).toBe('Signed out successfully.');
    const pt = await post('/auth/logout', {});
    expect(pt.body.message).toBe('Logout realizado com sucesso');
  });

  it('refuses a session issued before the last password change with a code', async () => {
    const user = await createUser({
      data: { lastPasswordChangedAt: new Date() },
    });
    const strategy = module.get(JwtStrategy);
    await expect(
      strategy.validate({
        sub: user.id,
        iat: Math.floor(Date.now() / 1000) - 3600,
      }),
    ).rejects.toMatchObject({
      status: 401,
      code: 'errors.auth.sessionPasswordChanged',
    });
  });

  it('answers forgot-password with the success text in English, and in Portuguese without a header', async () => {
    const user = await createUser({});
    const en = await post('/auth/forgot-password', { email: user.email }, 'en');
    expect(en.status).toBe(200);
    expect(en.body.message).toBe(
      'If an account with this email exists, a password reset link has been sent.',
    );
    const unknown = await post(
      '/auth/forgot-password',
      { email: 'ninguem@example.com' },
      'en',
    );
    expect(unknown.body.message).toBe(en.body.message);
    const pt = await post('/auth/forgot-password', { email: user.email });
    expect(pt.body.message).toBe(
      'Se uma conta com este email existir, um link de redefinição de senha foi enviado.',
    );
  });

  it('answers a rate-limited request with a translated 429', async () => {
    let limited: request.Response | undefined;
    for (let i = 0; i < 10 && !limited; i++) {
      const res = await post(
        '/auth/forgot-password',
        { email: 'ninguem@example.com' },
        'en',
      );
      if (res.status === 429) limited = res;
    }
    expect(limited).toBeDefined();
    expect(limited!.body.code).toBe('errors.common.tooManyRequests');
    expect(limited!.body.message).toBe(
      'Too many attempts. Please wait a few minutes and try again.',
    );
    const pt = await post('/auth/forgot-password', {
      email: 'ninguem@example.com',
    });
    expect(pt.status).toBe(429);
    expect(pt.body.message).toBe(
      'Muitas tentativas. Aguarde alguns minutos e tente novamente.',
    );
  });
});
