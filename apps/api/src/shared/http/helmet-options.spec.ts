import { Controller, Get, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import helmet from 'helmet';
import request from 'supertest';
import { buildHelmetOptions } from './helmet-options';
import { isSwaggerEnabled } from '../../swagger';

@Controller('ping')
class PingController {
  @Get()
  ping() {
    return { ok: true };
  }
}

const appWith = async (swaggerEnabled: boolean) => {
  const moduleRef = await Test.createTestingModule({
    controllers: [PingController],
  }).compile();
  const app = moduleRef.createNestApplication();
  app.use(helmet(buildHelmetOptions({ swaggerEnabled })));
  await app.init();
  return app;
};

describe('helmet options', () => {
  let app: INestApplication;

  afterEach(async () => {
    await app?.close();
  });

  it('sends API-appropriate security headers', async () => {
    app = await appWith(false);
    const res = await request(app.getHttpServer()).get('/ping').expect(200);

    expect(res.headers['content-security-policy']).toBe(
      "default-src 'none';frame-ancestors 'none';base-uri 'none';form-action 'none'",
    );
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['strict-transport-security']).toContain('max-age=');
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('leaves CSP off while Swagger UI is served', async () => {
    app = await appWith(true);
    const res = await request(app.getHttpServer()).get('/ping').expect(200);

    expect(res.headers['content-security-policy']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('isSwaggerEnabled', () => {
  it('is off in production unless explicitly enabled', () => {
    expect(isSwaggerEnabled({ NODE_ENV: 'production' })).toBe(false);
    expect(
      isSwaggerEnabled({ NODE_ENV: 'production', ENABLE_SWAGGER: 'true' }),
    ).toBe(true);
  });

  it('is on outside production unless explicitly disabled', () => {
    expect(isSwaggerEnabled({ NODE_ENV: 'development' })).toBe(true);
    expect(isSwaggerEnabled({})).toBe(true);
    expect(
      isSwaggerEnabled({ NODE_ENV: 'development', ENABLE_SWAGGER: 'false' }),
    ).toBe(false);
  });
});
