import { ExecutionContext, INestApplication } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { createAppValidationPipe } from '../../../../../shared/i18n/validation-exception.factory';
import { AllExceptionsFilter } from '../../../../../shared/filters/all-exceptions.filter';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { JwtAuthGuard } from '../../../../users/modules/auth/guards/jwt-auth.guard';
import { OrganizationPermissionsGuard } from '../../../guards/organization-permissions.guard';
import { CreateSignatureRequestController } from './create-signature-request.controller';
import { ListSignatureRequestsController } from './list-signature-requests.controller';
import { CreateSignatureRequestUseCase } from '../useCases/create-signature-request.useCase';
import { ListSignatureRequestsUseCase } from '../useCases/list-signature-requests.useCase';

jest.setTimeout(60_000);

describe('Sender signing errors (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;
  const orgId = '8d8c1f1e-0d0e-4f6e-9a39-6f0f5b1f0a11';

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      controllers: [
        CreateSignatureRequestController,
        ListSignatureRequestsController,
      ],
      providers: [
        {
          provide: CreateSignatureRequestUseCase,
          useValue: { execute: jest.fn() },
        },
        {
          provide: ListSignatureRequestsUseCase,
          useValue: { execute: jest.fn() },
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          ctx.switchToHttp().getRequest().user = { id: 'user-1' };
          return true;
        },
      })
      .overrideGuard(OrganizationPermissionsGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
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

  const invalidBody = { flowType: 'parallel', signers: [] };

  it('answers a create-request validation error in English', async () => {
    const res = await request(app.getHttpServer())
      .post(`/organizations/${orgId}/signature-requests`)
      .set('Accept-Language', 'en')
      .send(invalidBody);
    expect(res.status).toBe(400);
    expect(res.body.message).toContain(
      'Document version ID must be a valid UUID',
    );
  });

  it('keeps the Portuguese text without a header', async () => {
    const res = await request(app.getHttpServer())
      .post(`/organizations/${orgId}/signature-requests`)
      .send(invalidBody);
    expect(res.status).toBe(400);
    expect(res.body.message).toContain(
      'ID da versão do documento deve ser um UUID válido',
    );
  });

  it('translates the list query validation too', async () => {
    const res = await request(app.getHttpServer())
      .get(`/organizations/${orgId}/signature-requests?page=0`)
      .set('Accept-Language', 'en');
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('Page must be at least 1');
  });
});
