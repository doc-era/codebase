import { Controller, Get, INestApplication, Req } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Request } from 'express';
import request from 'supertest';
import { getClientIp, unmapIpv4 } from './get-client-ip';

@Controller('ip')
class IpController {
  @Get()
  ip(@Req() req: Request) {
    return { ip: getClientIp(req) ?? null };
  }
}

describe('getClientIp', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [IpController],
    }).compile();
    const expressApp =
      moduleRef.createNestApplication<NestExpressApplication>();
    // Same as main.ts: trust exactly one hop (the ALB)
    expressApp.set('trust proxy', 1);
    app = expressApp;
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('uses the address appended by the trusted proxy', async () => {
    const res = await request(app.getHttpServer())
      .get('/ip')
      .set('X-Forwarded-For', '203.0.113.7')
      .expect(200);
    expect(res.body.ip).toBe('203.0.113.7');
  });

  it('ignores entries a client prepends to X-Forwarded-For', async () => {
    // Client sent "X-Forwarded-For: 1.2.3.4"; the ALB appended the real address
    const res = await request(app.getHttpServer())
      .get('/ip')
      .set('X-Forwarded-For', '1.2.3.4, 198.51.100.9')
      .expect(200);
    expect(res.body.ip).toBe('198.51.100.9');
  });

  it('falls back to the socket address without the header', async () => {
    const res = await request(app.getHttpServer()).get('/ip').expect(200);
    expect(res.body.ip).toMatch(/127\.0\.0\.1|::1/);
  });
});

describe('unmapIpv4', () => {
  it('turns an IPv4-mapped IPv6 address into plain IPv4', () => {
    expect(unmapIpv4('::ffff:192.168.65.1')).toBe('192.168.65.1');
    expect(unmapIpv4('::FFFF:10.0.0.1')).toBe('10.0.0.1');
  });

  it('leaves IPv4 and real IPv6 addresses alone', () => {
    expect(unmapIpv4('203.0.113.7')).toBe('203.0.113.7');
    expect(unmapIpv4('2001:db8::1')).toBe('2001:db8::1');
    expect(unmapIpv4('::1')).toBe('::1');
  });
});
