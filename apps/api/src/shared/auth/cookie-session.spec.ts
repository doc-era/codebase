import {
  Controller,
  Get,
  INestApplication,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard, PassportModule } from '@nestjs/passport';
import { TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../tests/utils/createTestModule';
import { createUser } from '../../../tests/factories/user.factory';
import Admin from '../../database/models/admin.model';
import { CsrfGuard } from '../csrf/csrf.guard';
import { JwtAuthGuard } from '../../modules/users/modules/auth/guards/jwt-auth.guard';
import { JwtStrategy } from '../../modules/users/modules/auth/strategies/jwt.strategy';
import { AdminJwtStrategy } from '../../modules/admin/modules/auth/strategies/admin-jwt.strategy';
import { LoginController } from '../../modules/users/modules/auth/controllers/login.controller';
import { LogoutController } from '../../modules/users/modules/auth/controllers/logout.controller';
import { LogoutController as AdminLogoutController } from '../../modules/admin/modules/auth/controllers/logout.controller';
import { LoginUseCase } from '../../modules/users/modules/auth/useCases/login.useCase';
import { signAdminAccessToken } from './jwt-config';

@Controller('t')
class ProbeController {
  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() req: { user: { id: string } }) {
    return { id: req.user.id };
  }

  @Post('write')
  @UseGuards(JwtAuthGuard)
  write() {
    return { ok: true };
  }

  @Get('admin')
  @UseGuards(AuthGuard('admin-jwt'))
  admin(@Req() req: { user: { id: string } }) {
    return { id: req.user.id };
  }
}

type Cookie = { name: string; value: string; attrs: string[] };

function setCookies(res: request.Response): Record<string, Cookie> {
  const raw = res.headers['set-cookie'] as unknown as string[] | undefined;
  const cookies: Record<string, Cookie> = {};
  for (const line of raw ?? []) {
    const [pair, ...attrs] = line.split(';').map((part) => part.trim());
    const [name, ...value] = pair.split('=');
    cookies[name] = { name, value: value.join('='), attrs };
  }
  return cookies;
}

// Real HTTP round-trips; leave headroom when the machine is busy
jest.setTimeout(60_000);

describe('cookie session (login, CSRF, logout)', () => {
  let module: TestingModule;
  let app: INestApplication;
  let email: string;
  let userId: string;
  const password = 'password123';

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [PassportModule],
      controllers: [
        LoginController,
        LogoutController,
        AdminLogoutController,
        ProbeController,
      ],
      providers: [
        LoginUseCase,
        JwtStrategy,
        AdminJwtStrategy,
        { provide: APP_GUARD, useClass: CsrfGuard },
      ],
    }).compile();

    app = module.createNestApplication();
    app.use(cookieParser());
    await app.init();

    email = `cookie-${randomUUID()}@example.com`;
    const user = await createUser({
      data: {
        email,
        password: await bcrypt.hash(password, 4),
        lastPasswordChangedAt: null,
      },
    });
    userId = user.id;
  });

  afterAll(async () => {
    await app.close();
    await module.close();
  });

  afterEach(() => {
    delete process.env.COOKIE_DOMAIN;
  });

  async function login() {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password })
      .expect(200);
    const cookies = setCookies(res);
    return {
      res,
      cookies,
      header: `de_at=${cookies.de_at.value}; de_csrf=${cookies.de_csrf.value}`,
      csrf: cookies.de_csrf.value,
    };
  }

  it('sets an httpOnly session cookie and a readable CSRF cookie on login', async () => {
    const { res, cookies } = await login();

    expect(cookies.de_at.value).toBe(res.body.accessToken);
    expect(cookies.de_at.attrs).toEqual(
      expect.arrayContaining([
        'Path=/',
        'HttpOnly',
        'Secure',
        'SameSite=Lax',
        'Max-Age=86400',
      ]),
    );
    expect(cookies.de_at.attrs.some((a) => a.startsWith('Domain='))).toBe(
      false,
    );

    expect(cookies.de_csrf.value).toMatch(/^[a-f0-9]{64}$/);
    expect(cookies.de_csrf.attrs).not.toContain('HttpOnly');
    expect(cookies.de_csrf.attrs).toEqual(
      expect.arrayContaining(['Path=/', 'Secure', 'SameSite=Lax']),
    );
  });

  it('scopes the cookies to COOKIE_DOMAIN when set', async () => {
    process.env.COOKIE_DOMAIN = 'hml.docera.kairala.com.br';
    const { cookies } = await login();
    expect(cookies.de_at.attrs).toContain('Domain=hml.docera.kairala.com.br');
    expect(cookies.de_csrf.attrs).toContain('Domain=hml.docera.kairala.com.br');
  });

  it('keeps the existing CSRF token on a new login', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .set('Cookie', 'de_csrf=keep-me')
      .send({ email, password })
      .expect(200);
    expect(setCookies(res).de_csrf.value).toBe('keep-me');
  });

  it('authenticates with the cookie alone', async () => {
    const { header } = await login();
    const res = await request(app.getHttpServer())
      .get('/t/me')
      .set('Cookie', header)
      .expect(200);
    expect(res.body.id).toBe(userId);

    await request(app.getHttpServer()).get('/t/me').expect(401);
  });

  it('requires the CSRF header on cookie-authenticated writes', async () => {
    const { header, csrf } = await login();

    await request(app.getHttpServer())
      .post('/t/write')
      .set('Cookie', header)
      .expect(403);

    await request(app.getHttpServer())
      .post('/t/write')
      .set('Cookie', header)
      .set('X-CSRF-Token', 'wrong')
      .expect(403);

    await request(app.getHttpServer())
      .post('/t/write')
      .set('Cookie', header)
      .set('X-CSRF-Token', csrf)
      .expect(201);
  });

  it('still accepts a bearer token without CSRF (transition, scripts)', async () => {
    const { res } = await login();
    await request(app.getHttpServer())
      .post('/t/write')
      .set('Authorization', `Bearer ${res.body.accessToken}`)
      .expect(201);
  });

  it('does not accept a user session cookie as an admin session', async () => {
    const { cookies } = await login();
    await request(app.getHttpServer())
      .get('/t/admin')
      .set('Cookie', `de_admin_at=${cookies.de_at.value}`)
      .expect(401);
  });

  it('reads the admin session from its own cookie', async () => {
    const admin = await Admin.create({
      email: `admin-${randomUUID()}@example.com`,
      password: 'not-used-hash-placeholder',
      firstName: 'Ada',
      lastName: 'Admin',
      isActive: true,
    } as any);
    const token = signAdminAccessToken({ sub: admin.id, email: admin.email });

    const res = await request(app.getHttpServer())
      .get('/t/admin')
      .set('Cookie', `de_admin_at=${token}`)
      .expect(200);
    expect(res.body.id).toBe(admin.id);

    // A user route ignores the admin cookie
    await request(app.getHttpServer())
      .get('/t/me')
      .set('Cookie', `de_admin_at=${token}`)
      .expect(401);
  });

  it('clears the session and CSRF cookies on logout', async () => {
    const { header } = await login();
    const res = await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Cookie', header)
      .expect(200);
    const cookies = setCookies(res);
    expect(cookies.de_at.value).toBe('');
    expect(cookies.de_at.attrs.join(';')).toContain('Expires=Thu, 01 Jan 1970');
    expect(cookies.de_csrf.value).toBe('');
  });

  it('logs out even without a valid session', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Cookie', 'de_at=expired-or-garbage')
      .expect(200);
    expect(setCookies(res).de_at.value).toBe('');
  });

  it('keeps the CSRF cookie while the other session is still open', async () => {
    const res = await request(app.getHttpServer())
      .post('/admin/auth/logout')
      .set('Cookie', 'de_admin_at=x; de_at=y; de_csrf=z')
      .expect(200);
    const cookies = setCookies(res);
    expect(cookies.de_admin_at.value).toBe('');
    expect(cookies.de_csrf).toBeUndefined();
    expect(cookies.de_at).toBeUndefined();
  });
});
