import { S3Client } from '@aws-sdk/client-s3';
import { INestApplication } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../tests/mocks/email.mockModule';
import {
  fakeS3,
  setupPortalRequest,
} from '../../../tests/helpers/portal-requests';
import { createAppValidationPipe } from '../../shared/i18n/validation-exception.factory';
import { AllExceptionsFilter } from '../../shared/filters/all-exceptions.filter';
import { I18nService } from '../../shared/i18n/i18n.service';
import { EmailModule } from '../email/email.module';
import { PortalModule } from './portal.module';
import { PORTAL_UPLOAD_MAX_FILES } from './requests/upload-content-check';

jest.setTimeout(60_000);

describe('Portal errors (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;
  const s3 = fakeS3();

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [PortalModule, MockEmailModule],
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

  it('answers a wrong login in English with the code, and in Portuguese without a header', async () => {
    const s = await setupPortalRequest();
    const login = (language?: string) => {
      const req = request(app.getHttpServer())
        .post('/portal/auth/login')
        .set('X-Portal-Slug', s.organization.slug);
      if (language) req.set('Accept-Language', language);
      return req.send({ document: '52998224725', password: 'errada' });
    };

    const en = await login('en');
    expect(en.status).toBe(401);
    expect(en.body.code).toBe('errors.portal.auth.invalidLogin');
    expect(en.body.message).toBe('Invalid CPF/CNPJ or password.');

    const pt = await login();
    expect(pt.status).toBe(401);
    expect(pt.body.code).toBe('errors.portal.auth.invalidLogin');
    expect(pt.body.message).toBe('CPF/CNPJ ou senha inválidos');
  });

  it('answers an invalid activation link in both languages', async () => {
    const s = await setupPortalRequest();
    const activate = (language?: string) => {
      const req = request(app.getHttpServer())
        .post('/portal/auth/activate')
        .set('X-Portal-Slug', s.organization.slug);
      if (language) req.set('Accept-Language', language);
      return req.send({ token: 'nope', password: 'Senha@12345' });
    };

    const en = await activate('en');
    expect(en.status).toBe(400);
    expect(en.body.code).toBe('errors.portal.auth.invalidLink');
    expect(en.body.message).toBe('This link is invalid or has expired.');

    const pt = await activate();
    expect(pt.status).toBe(400);
    expect(pt.body.message).toBe('Link inválido ou expirado');
  });

  it('answers an unknown portal and translates DTO messages', async () => {
    const en = await request(app.getHttpServer())
      .get('/portal/context')
      .set('Accept-Language', 'en');
    expect(en.status).toBe(404);
    expect(en.body.code).toBe('errors.portal.auth.portalNotFound');
    expect(en.body.message).toBe('Portal not found.');

    const s = await setupPortalRequest();
    const dto = await request(app.getHttpServer())
      .post('/portal/auth/login')
      .set('X-Portal-Slug', s.organization.slug)
      .set('Accept-Language', 'en')
      .send({ document: '52998224725', password: '' });
    expect(dto.status).toBe(400);
    expect(dto.body.message).toBe('Password is required');
    const pt = await request(app.getHttpServer())
      .post('/portal/auth/login')
      .set('X-Portal-Slug', s.organization.slug)
      .send({ document: '52998224725', password: '' });
    expect(pt.body.message).toBe('Senha é obrigatória');
  });

  it('answers an upload over the size limit with the number formatted for the language', async () => {
    const s = await setupPortalRequest();
    const login = await request(app.getHttpServer())
      .post('/portal/auth/login')
      .set('X-Portal-Slug', s.organization.slug)
      .send({ document: '52998224725', password: 'Senha@12345' });
    expect(login.status).toBe(200);
    const raw = login.headers['set-cookie'] as unknown as string[];
    const at = raw.find((c) => c.startsWith('de_portal_at='))!.split(';')[0];
    const upload = (language?: string) => {
      const req = request(app.getHttpServer())
        .post(`/portal/requests/${s.request.id}/upload-url`)
        .set('X-Portal-Slug', s.organization.slug)
        .set('Cookie', at);
      if (language) req.set('Accept-Language', language);
      return req.send({
        filename: 'Contrato.pdf',
        mimeType: 'application/pdf',
        size: 10_240 * 1024 * 1024,
      });
    };

    const en = await upload('en');
    expect(en.status).toBe(400);
    expect(en.body.code).toBe('errors.portal.requests.uploadTooLarge');
    expect(en.body.message).toBe(
      'The file is 10,240 MB and the limit is 50 MB.',
    );

    const pt = await upload();
    expect(pt.status).toBe(400);
    expect(pt.body.message).toBe('O arquivo tem 10.240 MB e o limite é 50 MB');
  });

  it('keeps the file count in the DTO message in step with the upload limit', async () => {
    const s = await setupPortalRequest();
    const login = await request(app.getHttpServer())
      .post('/portal/auth/login')
      .set('X-Portal-Slug', s.organization.slug)
      .send({ document: '52998224725', password: 'Senha@12345' });
    const raw = login.headers['set-cookie'] as unknown as string[];
    const at = raw.find((c) => c.startsWith('de_portal_at='))!.split(';')[0];
    const files = Array.from(
      { length: PORTAL_UPLOAD_MAX_FILES + 1 },
      (_, i) => ({
        key: `k${i}`,
        filename: `${i}.pdf`,
      }),
    );
    const res = await request(app.getHttpServer())
      .post(`/portal/requests/${s.request.id}/submit`)
      .set('X-Portal-Slug', s.organization.slug)
      .set('Cookie', at)
      .set('Accept-Language', 'en')
      .send({ files });
    expect(res.status).toBe(400);
    expect(res.body.message).toBe(
      `Upload at most ${PORTAL_UPLOAD_MAX_FILES} files`,
    );
  });
});
