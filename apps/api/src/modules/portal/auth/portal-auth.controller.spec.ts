import { INestApplication, ValidationPipe } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../tests/mocks/email.mockModule';
import { setupPortalOrg, VALID_CPF } from '../../../../tests/helpers/portal';
import { createCustomerAccount } from '../../../../tests/factories/customerAccount.factory';
import { ThrottlerModule } from '@nestjs/throttler';
import { CsrfGuard } from '../../../shared/csrf/csrf.guard';
import { HttpThrottlerGuard } from '../../../shared/throttle/http-throttler.guard';
import { buildThrottlerOptions } from '../../../shared/throttle/throttle-limits';
import { EmailModule } from '../../email/email.module';
import { PortalModule } from '../portal.module';
import { AllExceptionsFilter } from '../../../shared/filters/all-exceptions.filter';
import { I18nService } from '../../../shared/i18n/i18n.service';
import Customer from '../../../database/models/customer.model';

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

const PROXY_SECRET = 'test-portal-proxy-secret';
let ipCounter = 0;
/** Headers the portal proxy sends: a distinct client address per call. */
const viaProxy = (ip = `203.0.113.${++ipCounter % 250}`) => ({
  'X-Portal-Client-IP': ip,
  'X-Portal-Proxy-Secret': PROXY_SECRET,
});

describe('PortalAuthController (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;
  const originalSecret = process.env.PORTAL_PROXY_SECRET;

  beforeAll(async () => {
    process.env.PORTAL_PROXY_SECRET = PROXY_SECRET;
    module = await createTestModuleBuilder({
      imports: [
        PortalModule,
        MockEmailModule,
        ThrottlerModule.forRoot(buildThrottlerOptions()),
      ],
      providers: [
        { provide: APP_GUARD, useClass: CsrfGuard },
        { provide: APP_GUARD, useClass: HttpThrottlerGuard },
      ],
    })
      .overrideModule(EmailModule)
      .useModule(MockEmailModule)
      .compile();
    app = module.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
    );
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
    if (originalSecret === undefined) delete process.env.PORTAL_PROXY_SECRET;
    else process.env.PORTAL_PROXY_SECRET = originalSecret;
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
      expect(res.body.code).toBe('errors.portal.auth.portalNotFound');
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
    expect(ctx.body).toEqual({
      organizationName: organization.name,
      defaultLanguage: 'pt-BR',
      timezone: organization.timezone,
    });

    const bad = await request(server)
      .post('/portal/auth/login')
      .set('X-Portal-Slug', slug)
      .send({ document: VALID_CPF, password: 'errada' });
    expect(bad.status).toBe(401);
    expect(bad.body.code).toBe('errors.portal.auth.invalidLogin');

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
      timezone: organization.timezone,
      representativeName: null,
      language: 'pt-BR',
    });

    // same session on another organization's portal address
    const other = await setupPortalOrg();
    const cross = await request(server)
      .get('/portal/auth/me')
      .set('X-Portal-Slug', other.organization.slug)
      .set('Cookie', jar);
    expect(cross.status).toBe(401);

    // logout skips CSRF: it must clear the cookies even without the header
    const out = await request(server)
      .post('/portal/auth/logout')
      .set('X-Portal-Slug', slug)
      .set('Cookie', jar);
    expect(out.status).toBe(204);
    expect(setCookies(out).de_portal_at.value).toBe('');
    expect(setCookies(out).de_portal_csrf.value).toBe('');
  });

  it('limits failed logins per CPF/CNPJ, whatever the client address', async () => {
    const server = app.getHttpServer();
    const { organization, customer } = await setupPortalOrg();
    await createCustomerAccount({
      organizationId: organization.id,
      customerId: customer.id,
    });
    const slug = organization.slug;

    for (let i = 0; i < 5; i++) {
      const res = await request(server)
        .post('/portal/auth/login')
        .set('X-Portal-Slug', slug)
        .set(viaProxy())
        .send({ document: VALID_CPF, password: 'errada' });
      expect(res.status).toBe(401);
    }
    // same document (other punctuation), from yet another address
    const blocked = await request(server)
      .post('/portal/auth/login')
      .set('X-Portal-Slug', slug)
      .set(viaProxy())
      .send({ document: '529.982.247-25', password: 'Senha@12345' });
    expect(blocked.status).toBe(429);

    // another document of the same portal is not affected
    const other = await request(server)
      .post('/portal/auth/login')
      .set('X-Portal-Slug', slug)
      .set(viaProxy())
      .send({ document: '11144477735', password: 'x' });
    expect(other.status).toBe(401);
  });

  it('limits forgot-password per CPF/CNPJ, whatever the client address', async () => {
    const server = app.getHttpServer();
    const { organization } = await setupPortalOrg();
    for (let i = 0; i < 5; i++) {
      await request(server)
        .post('/portal/auth/forgot-password')
        .set('X-Portal-Slug', organization.slug)
        .set(viaProxy())
        .send({ document: VALID_CPF })
        .expect(204);
    }
    await request(server)
      .post('/portal/auth/forgot-password')
      .set('X-Portal-Slug', organization.slug)
      .set(viaProxy())
      .send({ document: VALID_CPF })
      .expect(429);
  });

  it('per-IP login limit keys on X-Portal-Client-IP only with the right secret', async () => {
    const server = app.getHttpServer();
    const { organization } = await setupPortalOrg();
    const attempt = (headers: Record<string, string>, i: number) =>
      request(server)
        .post('/portal/auth/login')
        .set('X-Portal-Slug', organization.slug)
        .set(headers)
        // a different document each time: only the per-IP limit applies
        .send({ document: `000000000${i}`, password: 'x' });

    // 5/min per client: a 6th from the same browser address is refused...
    for (let i = 0; i < 5; i++) {
      expect((await attempt(viaProxy('198.51.100.50'), i)).status).toBe(401);
    }
    expect((await attempt(viaProxy('198.51.100.50'), 6)).status).toBe(429);
    // ...while another browser behind the same proxy still gets through
    expect((await attempt(viaProxy('198.51.100.51'), 7)).status).toBe(401);

    // wrong secret: the header is ignored and every request shares the peer
    // address bucket, so changing X-Portal-Client-IP does not reset the limit
    const forged = {
      'X-Portal-Client-IP': '198.51.100.99',
      'X-Portal-Proxy-Secret': 'wrong',
    };
    for (let i = 0; i < 5; i++) {
      await attempt(forged, i);
    }
    expect(
      (await attempt({ ...forged, 'X-Portal-Client-IP': '198.51.100.100' }, 9))
        .status,
    ).toBe(429);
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

  it('PATCH auth/me/language: needs the session and CSRF, validates, and updates the customer', async () => {
    const server = app.getHttpServer();
    const { organization, customer } = await setupPortalOrg();
    await createCustomerAccount({
      organizationId: organization.id,
      customerId: customer.id,
    });
    const slug = organization.slug;
    const login = await request(server)
      .post('/portal/auth/login')
      .set('X-Portal-Slug', slug)
      .set(viaProxy())
      .send({ document: VALID_CPF, password: 'Senha@12345' });
    expect(login.status).toBe(200);
    const cookies = setCookies(login);
    const csrf = cookies.de_portal_csrf.value;
    const jar = `de_portal_at=${cookies.de_portal_at.value}; de_portal_csrf=${csrf}`;
    const patch = () =>
      request(server)
        .patch('/portal/auth/me/language')
        .set('X-Portal-Slug', slug);

    expect((await patch().send({ language: 'en' })).status).toBe(401);
    expect(
      (await patch().set('Cookie', jar).send({ language: 'en' })).status,
    ).toBe(403);
    for (const language of ['fr', 'pt', null]) {
      const bad = await patch()
        .set('Cookie', jar)
        .set('X-CSRF-Token', csrf)
        .send({ language });
      expect(bad.status).toBe(400);
    }
    expect((await Customer.findByPk(customer.id))?.language).toBeNull();

    const ok = await patch()
      .set('Cookie', jar)
      .set('X-CSRF-Token', csrf)
      .send({ language: 'en' });
    expect(ok.status).toBe(200);
    expect(ok.body).toEqual({ language: 'en' });
    expect((await Customer.findByPk(customer.id))?.language).toBe('en');

    const me = await request(server)
      .get('/portal/auth/me')
      .set('X-Portal-Slug', slug)
      .set('Cookie', jar);
    expect(me.body.language).toBe('en');

    // the same session on another organization's portal is refused
    const other = await setupPortalOrg();
    const cross = await request(server)
      .patch('/portal/auth/me/language')
      .set('X-Portal-Slug', other.organization.slug)
      .set('Cookie', jar)
      .set('X-CSRF-Token', csrf)
      .send({ language: 'pt-BR' });
    expect(cross.status).toBe(401);
    expect((await Customer.findByPk(other.customer.id))?.language).toBeNull();
  });
});
