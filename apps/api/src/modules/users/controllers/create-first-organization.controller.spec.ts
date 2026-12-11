import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { createAppValidationPipe } from '../../../shared/i18n/validation-exception.factory';
import { JwtAuthGuard } from '../modules/auth/guards/jwt-auth.guard';
import { CreateFirstOrganizationUseCase } from '../useCases/create-first-organization.useCase';
import { CreateFirstOrganizationController } from './create-first-organization.controller';

/**
 * HTTP contract: the user comes from the session (never the body), the name
 * is validated and trimmed, and Accept-Language sets the org language.
 * create-first-organization.useCase.spec covers the behavior.
 */
describe('CreateFirstOrganizationController (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;
  const execute = jest.fn().mockResolvedValue({ id: 'org-1' });

  beforeAll(async () => {
    module = await Test.createTestingModule({
      controllers: [CreateFirstOrganizationController],
      providers: [
        { provide: CreateFirstOrganizationUseCase, useValue: { execute } },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          ctx.switchToHttp().getRequest().user = { id: 'user-1' };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(createAppValidationPipe());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    await module.close();
  });

  beforeEach(() => execute.mockClear());

  it('creates the organization for the signed-in user', async () => {
    const res = await request(app.getHttpServer())
      .post('/users/me/organizations')
      .set('Accept-Language', 'en-US')
      .send({ name: '  Escritório Silva ' });

    expect(res.status).toBe(201);
    expect(execute).toHaveBeenCalledWith({
      userId: 'user-1',
      name: 'Escritório Silva',
      language: 'en',
    });
  });

  it('rejects a userId in the body', async () => {
    const res = await request(app.getHttpServer())
      .post('/users/me/organizations')
      .send({ name: 'Escritório Silva', userId: 'someone-else' });
    expect(res.status).toBe(400);
    expect(execute).not.toHaveBeenCalled();
  });

  it.each([
    [{}],
    [{ name: '   ' }],
    [{ name: 'A' }],
    [{ name: 'x'.repeat(101) }],
  ])('rejects an invalid name %j', async (body) => {
    const res = await request(app.getHttpServer())
      .post('/users/me/organizations')
      .send(body);
    expect(res.status).toBe(400);
    expect(execute).not.toHaveBeenCalled();
  });
});
