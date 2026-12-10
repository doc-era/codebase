import { S3Client } from '@aws-sdk/client-s3';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../tests/mocks/email.mockModule';
import {
  fakeS3,
  SAMPLES,
  setupPortalRequest,
} from '../../../../tests/helpers/portal-requests';
import Document from '../../../database/models/document.model';
import { EmailModule } from '../../email/email.module';
import { PortalModule } from '../portal.module';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { HttpThrottlerGuard } from '../../../shared/throttle/http-throttler.guard';
import { buildThrottlerOptions } from '../../../shared/throttle/throttle-limits';
import { signPortalAccessToken } from '../../../shared/auth/jwt-config';

jest.setTimeout(60_000);

describe('PortalRequestsController (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;
  const s3 = fakeS3();

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [
        PortalModule,
        MockEmailModule,
        ThrottlerModule.forRoot(buildThrottlerOptions()),
      ],
      // As in AppModule: the global rate limit
      providers: [{ provide: APP_GUARD, useClass: HttpThrottlerGuard }],
    })
      .overrideModule(EmailModule)
      .useModule(MockEmailModule)
      .overrideProvider('S3_CLIENT')
      .useValue({ send: s3.send })
      .overrideProvider('S3_PRESIGN_CLIENT')
      .useValue(
        new S3Client({
          region: 'us-east-1',
          endpoint: 'http://127.0.0.1:9000',
          forcePathStyle: true,
          credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
        }),
      )
      .compile();
    app = module.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  beforeEach(() => s3.objects.clear());

  afterAll(async () => {
    await app.close();
    await module.close();
  });

  async function portalClient() {
    const s = await setupPortalRequest();
    const login = await request(app.getHttpServer())
      .post('/portal/auth/login')
      .set('X-Portal-Slug', s.organization.slug)
      .send({ document: '52998224725', password: 'Senha@12345' });
    expect(login.status).toBe(200);
    const raw = login.headers['set-cookie'] as unknown as string[];
    const at = raw.find((c) => c.startsWith('de_portal_at='))!.split(';')[0];
    const get = (path: string) =>
      request(app.getHttpServer())
        .get(path)
        .set('X-Portal-Slug', s.organization.slug)
        .set('Cookie', at);
    const post = (path: string, body: object) =>
      request(app.getHttpServer())
        .post(path)
        .set('X-Portal-Slug', s.organization.slug)
        .set('Cookie', at)
        .send(body);
    return { s, get, post };
  }

  it.each([
    ['GET', '/portal/requests'],
    [
      'POST',
      '/portal/requests/3b241101-e2bb-4255-8caf-4136c566a962/upload-url',
    ],
    ['POST', '/portal/requests/3b241101-e2bb-4255-8caf-4136c566a962/submit'],
  ])('%s %s requires a portal session', async (method, path) => {
    const s = await setupPortalRequest();
    const req = request(app.getHttpServer());
    const res = await (method === 'GET' ? req.get(path) : req.post(path))
      .set('X-Portal-Slug', s.organization.slug)
      .send({});
    expect(res.status).toBe(401);
  });

  it('upload-url, PUT, submit, then the request lists as submitted with its file', async () => {
    const { s, get, post } = await portalClient();

    const list = await get('/portal/requests');
    expect(list.status).toBe(200);
    expect(list.body.items).toEqual([
      expect.objectContaining({
        id: s.request.id,
        status: 'pending',
        files: [],
      }),
    ]);

    const signed = await post(`/portal/requests/${s.request.id}/upload-url`, {
      filename: 'Contrato.pdf',
      mimeType: 'application/pdf',
      size: SAMPLES.pdf.length,
    });
    expect(signed.status).toBe(200);
    expect(signed.body).toMatchObject({
      key: expect.stringMatching(/^portal-uploads\//),
      url: expect.stringContaining('X-Amz-Signature='),
      headers: { 'Content-Type': 'application/pdf' },
      expiresIn: 900,
    });
    // What the browser's PUT leaves in the bucket
    s3.put(signed.body.key, SAMPLES.pdf, 'application/pdf');

    const submit = await post(`/portal/requests/${s.request.id}/submit`, {
      files: [{ key: signed.body.key, filename: 'Contrato.pdf' }],
    });
    expect(submit.status).toBe(200);
    expect(submit.body).toEqual({ status: 'submitted' });

    const after = await get('/portal/requests');
    const doc = await Document.findOne({
      where: { createdByCustomerAccountId: s.session.accountId },
    });
    expect(after.body.items[0]).toMatchObject({
      status: 'submitted',
      files: [{ documentId: doc!.id, name: 'Contrato.pdf' }],
    });

    // The client sees it in Documentos too
    const docs = await get(`/portal/documents/${doc!.id}`);
    expect(docs.status).toBe(200);
  });

  it('upload-url: 60 per minute per portal session, other sessions unaffected', async () => {
    const s = await setupPortalRequest();
    const cookieFor = (accountId: string) =>
      `de_portal_at=${signPortalAccessToken({
        sub: accountId,
        org: s.organization.id,
        cust: s.customer.id,
      })}`;
    const ask = (cookie: string) =>
      request(app.getHttpServer())
        .post(`/portal/requests/${s.request.id}/upload-url`)
        .set('X-Portal-Slug', s.organization.slug)
        .set('Cookie', cookie)
        .send({ filename: 'a.pdf', mimeType: 'application/pdf', size: 10 });

    const mine = cookieFor(s.account.id);
    for (let i = 0; i < 60; i++) {
      expect((await ask(mine)).status).toBe(200);
    }
    expect((await ask(mine)).status).toBe(429);

    // Another client's session (same address) still gets its URLs
    const other = await setupPortalRequest();
    const otherRes = await request(app.getHttpServer())
      .post(`/portal/requests/${other.request.id}/upload-url`)
      .set('X-Portal-Slug', other.organization.slug)
      .set(
        'Cookie',
        `de_portal_at=${signPortalAccessToken({
          sub: other.account.id,
          org: other.organization.id,
          cust: other.customer.id,
        })}`,
      )
      .send({ filename: 'a.pdf', mimeType: 'application/pdf', size: 10 });
    expect(otherRes.status).toBe(200);
  });

  it('validates the bodies', async () => {
    const { s, post } = await portalClient();
    const base = `/portal/requests/${s.request.id}`;

    expect(
      (
        await post(`${base}/upload-url`, {
          filename: 'a.pdf',
          mimeType: 'application/pdf',
          size: 0,
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await post(`${base}/upload-url`, {
          filename: '',
          mimeType: 'application/pdf',
          size: 10,
        })
      ).status,
    ).toBe(400);
    expect((await post(`${base}/submit`, { files: [] })).status).toBe(400);
    const tooMany = Array.from({ length: 21 }, (_, i) => ({
      key: `k${i}`,
      filename: `${i}.pdf`,
    }));
    expect((await post(`${base}/submit`, { files: tooMany })).status).toBe(400);
    expect(
      (
        await post('/portal/requests/not-a-uuid/submit', {
          files: [{ key: 'k', filename: 'a' }],
        })
      ).status,
    ).toBe(400);
  });
});
