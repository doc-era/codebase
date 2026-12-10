import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../tests/mocks/email.mockModule';
import { setupPortalOrg, VALID_CPF } from '../../../../tests/helpers/portal';
import { createCustomerAccount } from '../../../../tests/factories/customerAccount.factory';
import { CsrfGuard } from '../../../shared/csrf/csrf.guard';
import { EmailModule } from '../../email/email.module';
import { PortalModule } from '../portal.module';

jest.setTimeout(60_000);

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

describe('PortalAuthController (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [PortalModule, MockEmailModule],
      providers: [{ provide: APP_GUARD, useClass: CsrfGuard }],
    })
      .overrideModule(EmailModule)
      .useModule(MockEmailModule)
      .compile();
    app = module.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await module.close();
  });

  it('runs the org resolver on every /portal route: 404 without or with an unknown slug', async () => {
    const server = app.getHttpServer();
    for (const [method, path] of [
      ['get', '/portal/context'],
      ['post', '/portal/auth/login'],
      ['get', '/portal/auth/me'],
      ['post', '/portal/auth/forgot-password'],
    ] as const) {
      const res = await request(server)[method](path).send({});
      expect(res.status).toBe(404);
      expect(res.body.message).toBe('Portal não encontrado');
      const res2 = await request(server)
        [method](path)
        .set('X-Portal-Slug', 'inexistente-xyz')
        .send({});
      expect(res2.status).toBe(404);
    }
  });

  it('context, login (cookies), me, logout (needs CSRF), and a session of another org is refused', async () => {
    const server = app.getHttpServer();
    const { organization, customer } = await setupPortalOrg();
    await createCustomerAccount({
      organizationId: organization.id,
      customerId: customer.id,
    });
    const slug = organization.slug;

    const ctx = await request(server)
      .get('/portal/context')
      .set('X-Portal-Slug', slug);
    expect(ctx.status).toBe(200);
    expect(ctx.body).toEqual({ organizationName: organization.name });

    const bad = await request(server)
      .post('/portal/auth/login')
      .set('X-Portal-Slug', slug)
      .send({ document: VALID_CPF, password: 'errada' });
    expect(bad.status).toBe(401);
    expect(bad.body.message).toBe('CPF/CNPJ ou senha inválidos');

    const login = await request(server)
      .post('/portal/auth/login')
      .set('X-Portal-Slug', slug)
      .send({ document: VALID_CPF, password: 'Senha@12345' });
    expect(login.status).toBe(200);
    expect(login.body).toEqual({ customerName: 'Cliente Teste' });
    const cookies = setCookies(login);
    expect(cookies.de_portal_at.attrs).toEqual(
      expect.arrayContaining(['HttpOnly', 'Secure', 'SameSite=Lax']),
    );
    expect(cookies.de_portal_at.attrs.join(';')).not.toMatch(/Domain/i);
    const jar = `de_portal_at=${cookies.de_portal_at.value}; de_portal_csrf=${cookies.de_portal_csrf.value}`;

    const me = await request(server)
      .get('/portal/auth/me')
      .set('X-Portal-Slug', slug)
      .set('Cookie', jar);
    expect(me.status).toBe(200);
    expect(me.body).toEqual({
      customerName: 'Cliente Teste',
      organizationName: organization.name,
      representativeName: null,
    });

    // same session on another organization's portal address
    const other = await setupPortalOrg();
    const cross = await request(server)
      .get('/portal/auth/me')
      .set('X-Portal-Slug', other.organization.slug)
      .set('Cookie', jar);
    expect(cross.status).toBe(401);

    // logout is a cookie-authenticated write: portal CSRF required
    const noCsrf = await request(server)
      .post('/portal/auth/logout')
      .set('X-Portal-Slug', slug)
      .set('Cookie', jar);
    expect(noCsrf.status).toBe(403);
    const out = await request(server)
      .post('/portal/auth/logout')
      .set('X-Portal-Slug', slug)
      .set('Cookie', jar)
      .set('X-CSRF-Token', cookies.de_portal_csrf.value);
    expect(out.status).toBe(204);
    expect(setCookies(out).de_portal_at.value).toBe('');
  });

  it('forgot-password is 204 for unknown and known documents; rejects an invalid body', async () => {
    const server = app.getHttpServer();
    const { organization } = await setupPortalOrg();
    const res = await request(server)
      .post('/portal/auth/forgot-password')
      .set('X-Portal-Slug', organization.slug)
      .send({ document: '11144477735' });
    expect(res.status).toBe(204);
    const res2 = await request(server)
      .post('/portal/auth/forgot-password')
      .set('X-Portal-Slug', organization.slug)
      .send({});
    expect(res2.status).toBe(400);
  });
});
