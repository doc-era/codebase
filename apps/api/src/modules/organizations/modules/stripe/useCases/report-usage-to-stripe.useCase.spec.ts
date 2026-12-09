import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import {
  createOrgWithSubscription,
  stripeLinkedSubscription,
} from '../../../../../../tests/helpers/billing';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { SubscriptionStatus } from '../../../../../database/enums/SubscriptionStatus';
import { CalculateStorageUseCase } from '../../../../storage/useCases/calculate-storage.useCase';
import { ReportOcrPagesToStripeUseCase } from './reportOcrToStripe.useCase';
import { ReportDocumentSignedToStripeUseCase } from './reportDocumentSignedToStripe.useCase';
import { ReportStorageToStripeUseCase } from './report-storage-to-stripe.useCase';

/**
 * Usage reports (OCR pages, signed documents, storage) only go to Stripe for
 * organizations billed through Stripe. The free trial every registration
 * starts with has no payment provider: its usage is skipped without an error,
 * so OCR, signing and the storage job never fail because of it.
 */
describe('Usage reports to Stripe', () => {
  let module: TestingModule;
  const stripe = {
    billing: {
      meterEvents: {
        create: jest.fn(async (params: { identifier?: string }) => ({
          identifier: params.identifier ?? randomUUID(),
        })),
      },
    },
  };
  const calculateStorage = {
    execute: jest.fn(async () => ({ storageGB: 3.7 })),
  };

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        ReportOcrPagesToStripeUseCase,
        ReportDocumentSignedToStripeUseCase,
        ReportStorageToStripeUseCase,
        { provide: CalculateStorageUseCase, useValue: calculateStorage },
      ],
    })
      .overrideProvider('STRIPE_CLIENT')
      .useValue(stripe)
      .compile();
  });

  afterAll(() => module.close());

  const trialOrg = () =>
    createOrgWithSubscription({
      subscription: {
        status: SubscriptionStatus.TRIAL,
        paymentProvider: null,
        trialStartsAt: new Date(),
        trialEndsAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
      },
    });

  const reports = () => ({
    ocr: (organizationId: string) =>
      module.get(ReportOcrPagesToStripeUseCase).execute({
        organizationId,
        documentVersionId: randomUUID(),
        pageCount: 4,
      }),
    signed: (organizationId: string) =>
      module.get(ReportDocumentSignedToStripeUseCase).execute({
        organizationId,
      }),
    storage: (organizationId: string) =>
      module.get(ReportStorageToStripeUseCase).execute({ organizationId }),
  });

  it.each(['ocr', 'signed', 'storage'] as const)(
    '%s: a trial organization is skipped without error and nothing reaches Stripe',
    async (kind) => {
      const { organization } = await trialOrg();

      await expect(reports()[kind](organization.id)).resolves.toBeNull();

      expect(stripe.billing.meterEvents.create).not.toHaveBeenCalled();
    },
  );

  it.each(['ocr', 'signed', 'storage'] as const)(
    '%s: an organization without a subscription is skipped without error',
    async (kind) => {
      const organization = await createOrganization();

      await expect(reports()[kind](organization.id)).resolves.toBeNull();
      expect(stripe.billing.meterEvents.create).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['ocr', 'ocr_pages_processed', '4'],
    ['signed', 'documents_signed', undefined],
    ['storage', 'org_storage_gb', '3'],
  ] as const)(
    '%s: a Stripe organization is reported to its customer',
    async (kind, eventName, value) => {
      const { subscription, organization } = await createOrgWithSubscription({
        subscription: stripeLinkedSubscription({
          status: SubscriptionStatus.ACTIVE,
        }),
      });

      await expect(reports()[kind](organization.id)).resolves.toMatchObject({
        organizationId: organization.id,
      });

      expect(stripe.billing.meterEvents.create).toHaveBeenCalledTimes(1);
      expect(stripe.billing.meterEvents.create.mock.calls[0][0]).toMatchObject({
        event_name: eventName,
        payload: {
          stripe_customer_id: subscription.stripeCustomerId,
          ...(value ? { value } : {}),
        },
      });
    },
  );
});
