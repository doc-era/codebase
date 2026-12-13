import { Controller, Get, INestApplication, Param } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { createTestModuleBuilder } from '../../../../../tests/utils/createTestModule';
import { AllExceptionsFilter } from '../../../../shared/filters/all-exceptions.filter';
import { I18nService } from '../../../../shared/i18n/i18n.service';
import { GetOrganizationSubscriptionUseCase } from '../subscriptions/useCases/get-organization-subscription.useCase';

jest.setTimeout(60_000);

@Controller('billing-probe')
class BillingProbeController {
  constructor(
    private readonly getSubscription: GetOrganizationSubscriptionUseCase,
  ) {}

  @Get(':orgId')
  get(@Param('orgId') orgId: string) {
    return this.getSubscription.execute(orgId);
  }
}

describe('Billing errors (HTTP)', () => {
  let module: TestingModule;
  let app: INestApplication;
  const unknownOrg = '00000000-0000-4000-8000-000000000000';

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      controllers: [BillingProbeController],
      providers: [GetOrganizationSubscriptionUseCase],
    }).compile();
    app = module.createNestApplication();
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

  it.each([
    ['pt-BR', 'Assinatura não encontrada'],
    ['en', 'Subscription not found'],
  ])(
    'answers 404 in %s with the same status and a code',
    async (lang, message) => {
      const res = await request(app.getHttpServer())
        .get(`/billing-probe/${unknownOrg}`)
        .set('Accept-Language', lang);

      expect(res.status).toBe(404);
      expect(res.body.message).toBe(message);
      expect(res.body.code).toBe('errors.subscriptions.notFound');
    },
  );
});
