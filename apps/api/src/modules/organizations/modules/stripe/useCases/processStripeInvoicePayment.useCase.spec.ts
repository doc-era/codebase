import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import { randomUUID } from 'node:crypto';
import Stripe from 'stripe';
import Payment from '../../../../../database/models/payment.model';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';
import { PaymentStatus } from '../../../../../database/enums/PaymentStatus';
import { createOrganization } from '../../../../../../tests/factories/organization.factory';
import { createSubscription } from '../../../../../../tests/factories/subscription.factory';
import { NonRetryableWebhookError } from '../errors/non-retryable-webhook.error';
import { ProcessStripeInvoicePaymentUseCase } from './processStripeInvoicePayment.useCase';

const buildInvoice = (
  stripeSubscriptionId: string | null,
  overrides: Partial<Stripe.Invoice> = {},
): Stripe.Invoice =>
  ({
    id: `in_${randomUUID()}`,
    status: 'paid',
    amount_paid: 4990,
    currency: 'brl',
    number: 'INV-0001',
    hosted_invoice_url: 'https://stripe.test/invoice',
    invoice_pdf: 'https://stripe.test/invoice.pdf',
    customer: 'cus_test',
    period_start: 1_700_000_000,
    period_end: 1_702_592_000,
    status_transitions: { paid_at: 1_700_000_100 },
    lines: {
      data: [
        {
          parent: stripeSubscriptionId
            ? {
                subscription_item_details: {
                  subscription: stripeSubscriptionId,
                },
              }
            : null,
        },
      ],
    },
    ...overrides,
  }) as unknown as Stripe.Invoice;

describe('ProcessStripeInvoicePaymentUseCase', () => {
  let module: TestingModule;
  let useCase: ProcessStripeInvoicePaymentUseCase;

  const createStripeSubscription = async () => {
    const organization = await createOrganization();
    const stripeSubscriptionId = `sub_${randomUUID()}`;
    const subscription = await createSubscription({
      data: {
        organizationId: organization.id,
        paymentProvider: PaymentProvider.STRIPE,
        providerSubscriptionId: stripeSubscriptionId,
      },
    });
    return { subscription, stripeSubscriptionId };
  };

  const paymentsFor = (invoiceId: string) =>
    Payment.findAll({
      where: {
        paymentProvider: PaymentProvider.STRIPE,
        providerPaymentId: invoiceId,
      },
    });

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [ProcessStripeInvoicePaymentUseCase],
    })
      .overrideProvider('STRIPE_CLIENT')
      .useValue({ charges: { retrieve: jest.fn() } })
      .compile();

    useCase = module.get(ProcessStripeInvoicePaymentUseCase);
  });

  afterAll(async () => {
    await module.close();
  });

  it('creates a payment for a new invoice', async () => {
    const { subscription, stripeSubscriptionId } =
      await createStripeSubscription();
    const invoice = buildInvoice(stripeSubscriptionId);

    const payment = await useCase.execute({ invoice });

    expect(payment).toMatchObject({
      subscriptionId: subscription.id,
      providerPaymentId: invoice.id,
      status: PaymentStatus.PAID,
      currency: 'BRL',
    });
    expect(Number(payment.amount)).toBe(49.9);
  });

  it('updates the same row when the event is delivered again', async () => {
    const { stripeSubscriptionId } = await createStripeSubscription();
    const invoice = buildInvoice(stripeSubscriptionId, { status: 'open' });

    const first = await useCase.execute({ invoice });
    const second = await useCase.execute({
      invoice: { ...invoice, status: 'paid' } as Stripe.Invoice,
    });

    expect(second.id).toBe(first.id);
    const rows = await paymentsFor(invoice.id);
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe(PaymentStatus.PAID);
  });

  it('stores one row when the same invoice is processed concurrently', async () => {
    const { stripeSubscriptionId } = await createStripeSubscription();
    const invoice = buildInvoice(stripeSubscriptionId);

    const results = await Promise.all([
      useCase.execute({ invoice }),
      useCase.execute({ invoice }),
      useCase.execute({ invoice }),
    ]);

    expect(new Set(results.map((p) => p.id)).size).toBe(1);
    expect(await paymentsFor(invoice.id)).toHaveLength(1);
  });

  it('rejects a second payment row for the same provider id at the DB level', async () => {
    const { subscription, stripeSubscriptionId } =
      await createStripeSubscription();
    const invoice = buildInvoice(stripeSubscriptionId);
    const payment = await useCase.execute({ invoice });

    await expect(
      Payment.create({
        subscriptionId: subscription.id,
        paymentProvider: PaymentProvider.STRIPE,
        providerPaymentId: payment.providerPaymentId,
        amount: 1,
        currency: 'BRL',
        status: PaymentStatus.PAID,
        periodStart: new Date(),
        periodEnd: new Date(),
      } as any),
    ).rejects.toThrow();
  });

  it('flags invoices without a subscription as non-retryable', async () => {
    await expect(
      useCase.execute({ invoice: buildInvoice(null) }),
    ).rejects.toBeInstanceOf(NonRetryableWebhookError);

    await expect(
      useCase.execute({
        invoice: buildInvoice(null, {
          lines: { data: [] },
        } as unknown as Partial<Stripe.Invoice>),
      }),
    ).rejects.toBeInstanceOf(NonRetryableWebhookError);
  });

  it('throws NotFoundException when the local subscription does not exist yet', async () => {
    await expect(
      useCase.execute({ invoice: buildInvoice(`sub_${randomUUID()}`) }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.stripe.invoiceSubscriptionNotFound',
    });
  });
});
