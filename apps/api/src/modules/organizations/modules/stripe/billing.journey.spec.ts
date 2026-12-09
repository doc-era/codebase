import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import Stripe from 'stripe';
import { createTestModuleBuilder } from '../../../../../tests/utils/createTestModule';
import {
  buildStripeSubscription,
  createOrgWithSubscription,
  findOrCreateProductBySlug,
  reloadSubscription,
  stripeError,
  uniqueId,
} from '../../../../../tests/helpers/billing';
import { createUser } from '../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../tests/factories/organizationMember.factory';
import Payment from '../../../../database/models/payment.model';
import { PaymentStatus } from '../../../../database/enums/PaymentStatus';
import { SubscriptionStatus } from '../../../../database/enums/SubscriptionStatus';
import { CheckWorkflowsProductActiveUseCase } from '../products/useCases/check-workflows-product-active.useCase';
import { CheckSubscriptionAccessUseCase } from '../subscriptions/useCases/check-subscription-access.useCase';
import { StripeWebhookController } from './controllers/webhook.controller';
import { CancelStripeSubscriptionUseCase } from './useCases/cancelStripeSubscription.useCase';
import { CreateStripeSubscriptionUseCase } from './useCases/createStripeSubscription.useCase';
import { ProcessStripeInvoicePaymentUseCase } from './useCases/processStripeInvoicePayment.useCase';
import { SyncStripeSubscriptionUseCase } from './useCases/syncStripeSubscription.useCase';

// Real HTTP round-trips; leave headroom when the machine is busy
jest.setTimeout(30_000);

/**
 * Billing end to end, below the HTTP layer of the webhook: real signature
 * verification (Stripe SDK, no network), real use cases and database, and
 * the same gate the approval-workflows routes use to decide access.
 * Only the Stripe API calls are faked, through a small "what Stripe has now"
 * state that the webhook handlers read back.
 */
describe('Billing journey (activate → webhooks → feature access → cancel)', () => {
  let module: TestingModule;
  let app: INestApplication;
  let webhookSecret: string;
  let workflowsGate: CheckWorkflowsProductActiveUseCase;
  let access: CheckSubscriptionAccessUseCase;

  const realStripe = new Stripe('sk_test_fake');
  /** Subscriptions as Stripe currently has them, by id */
  const stripeState = new Map<string, Stripe.Subscription>();

  const stripe = {
    webhooks: realStripe.webhooks,
    customers: { create: jest.fn(), update: jest.fn() },
    paymentMethods: { attach: jest.fn() },
    charges: { retrieve: jest.fn() },
    subscriptions: {
      create: jest.fn(),
      update: jest.fn(),
      retrieve: jest.fn(async (id: string) => {
        const sub = stripeState.get(id);
        if (!sub)
          throw stripeError(
            'invalid_request_error',
            `No such subscription: '${id}'`,
            'resource_missing',
          );
        return sub;
      }),
    },
  };

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      controllers: [StripeWebhookController],
      providers: [
        SyncStripeSubscriptionUseCase,
        ProcessStripeInvoicePaymentUseCase,
        CreateStripeSubscriptionUseCase,
        CancelStripeSubscriptionUseCase,
        CheckWorkflowsProductActiveUseCase,
        CheckSubscriptionAccessUseCase,
      ],
    })
      .overrideProvider('STRIPE_CLIENT')
      .useValue(stripe)
      .compile();

    // Same as main.ts: the webhook verifies the signature over the raw body
    app = module.createNestApplication({ rawBody: true, logger: false });
    await app.init();

    webhookSecret = module.get(ConfigService).get('STRIPE_WEBHOOK_SECRET')!;
    workflowsGate = module.get(CheckWorkflowsProductActiveUseCase);
    access = module.get(CheckSubscriptionAccessUseCase);
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    stripe.customers.create.mockImplementation(async () => ({
      id: uniqueId('cus'),
    }));
  });

  // --- Stripe side -------------------------------------------------------

  const event = (type: string, object: unknown) =>
    JSON.stringify({
      id: uniqueId('evt'),
      object: 'event',
      api_version: '2025-09-30.clover',
      type,
      data: { object },
    });

  const deliver = (payload: string, signature?: string) =>
    request(app.getHttpServer())
      .post('/stripe/webhook')
      .set('content-type', 'application/json')
      .set(
        'stripe-signature',
        signature ??
          realStripe.webhooks.generateTestHeaderString({
            payload,
            secret: webhookSecret,
          }),
      )
      .send(payload);

  /** Stripe changes the subscription and sends customer.subscription.<type> */
  const stripeUpdates = (
    id: string,
    changes: Record<string, unknown>,
    type = 'updated',
  ) => {
    const current = stripeState.get(id)!;
    const next = { ...current, ...changes } as Stripe.Subscription;
    stripeState.set(id, next);
    return deliver(event(`customer.subscription.${type}`, next));
  };

  const invoice = (stripeSubscriptionId: string, status: string) => ({
    id: uniqueId('in'),
    object: 'invoice',
    status,
    amount_paid: status === 'paid' ? 4990 : 0,
    currency: 'brl',
    number: `DOC-${randomUUID().slice(0, 6)}`,
    customer: 'cus_x',
    period_start: 1_767_225_600,
    period_end: 1_769_904_000,
    status_transitions: { paid_at: status === 'paid' ? 1_767_225_700 : null },
    lines: {
      data: [
        {
          parent: {
            subscription_item_details: { subscription: stripeSubscriptionId },
          },
        },
      ],
    },
  });

  // --- Doc Era side ------------------------------------------------------

  const trialOrgWithWorkflows = async () => {
    const workflows = await findOrCreateProductBySlug('document-workflows', {
      name: 'Workflows de Aprovação',
    });
    const { organization, subscription } = await createOrgWithSubscription({
      organization: { document: '12.345.678/0001-90' },
      subscription: {
        status: SubscriptionStatus.TRIAL,
        trialEndsAt: new Date(Date.now() - 60_000), // trial is over
      },
      products: [workflows],
    });
    const owner = await createUser({});
    await createOrganizationMember({
      data: { organizationId: organization.id, userId: owner.id },
    });
    return { organization, subscription, workflows };
  };

  /** Org activates billing; Stripe answers "incomplete" until the 1st invoice is paid. */
  const activate = async (organizationId: string, priceId: string) => {
    const stripeSub = buildStripeSubscription({
      status: 'incomplete',
      items: [{ priceId }],
    });
    stripeState.set(stripeSub.id, stripeSub);
    stripe.subscriptions.create.mockResolvedValueOnce(stripeSub);
    await module.get(CreateStripeSubscriptionUseCase).execute({
      organizationId,
      paymentMethodId: 'pm_card_visa',
    });
    return stripeSub.id;
  };

  const canUseWorkflows = (organizationId: string) =>
    workflowsGate.execute({ organizationId });

  it('pay → use → payment fails → recover → cancel at period end → period ends → no access', async () => {
    const { organization, subscription, workflows } =
      await trialOrgWithWorkflows();
    const orgId = organization.id;

    const stripeSubId = await activate(orgId, workflows.stripePriceId!);

    // Not paid yet (incomplete): no access, neither from activation nor
    // from the webhook that reports the incomplete subscription
    expect(await canUseWorkflows(orgId)).toBe(false);
    await stripeUpdates(stripeSubId, { status: 'incomplete' }).expect(200);
    expect(await canUseWorkflows(orgId)).toBe(false);

    // First invoice paid; Stripe then moves the subscription to active
    const paid = invoice(stripeSubId, 'paid');
    await deliver(event('invoice.payment_succeeded', paid)).expect(200);
    await stripeUpdates(stripeSubId, { status: 'active' }).expect(200);

    expect(await reloadSubscription(subscription.id)).toMatchObject({
      status: SubscriptionStatus.ACTIVE,
      providerSubscriptionId: stripeSubId,
    });
    expect(await canUseWorkflows(orgId)).toBe(true);
    const payments = await Payment.findAll({
      where: { subscriptionId: subscription.id },
    });
    expect(payments).toHaveLength(1);
    expect(payments[0].providerPaymentId).toBe(paid.id);
    expect(payments[0].status).toBe(PaymentStatus.PAID);

    // Renewal fails: Stripe marks the subscription past_due → access removed
    await deliver(
      event('invoice.payment_failed', invoice(stripeSubId, 'open')),
    ).expect(200);
    await stripeUpdates(stripeSubId, { status: 'past_due' }).expect(200);
    expect(await canUseWorkflows(orgId)).toBe(false);
    expect(await access.execute({ organizationId: orgId })).toMatchObject({
      hasAccess: false,
      reason: 'past_due',
    });

    // Card updated, retry succeeds → access back
    await stripeUpdates(stripeSubId, { status: 'active' }).expect(200);
    expect(await canUseWorkflows(orgId)).toBe(true);

    // Org cancels: at period end, so access stays for the paid period
    stripe.subscriptions.update.mockImplementationOnce(async (id: string) => {
      const next = {
        ...stripeState.get(id)!,
        cancel_at_period_end: true,
        canceled_at: 1_768_000_000,
      } as Stripe.Subscription;
      stripeState.set(id, next);
      return next;
    });
    await module
      .get(CancelStripeSubscriptionUseCase)
      .execute({ organizationId: orgId });
    await deliver(
      event('customer.subscription.updated', stripeState.get(stripeSubId)),
    ).expect(200);

    expect(await canUseWorkflows(orgId)).toBe(true);
    expect(await access.execute({ organizationId: orgId })).toMatchObject({
      hasAccess: true,
      subscription: { canceledAt: new Date(1_768_000_000 * 1000) },
    });

    // Period ends: Stripe deletes the subscription → access removed
    await stripeUpdates(stripeSubId, { status: 'canceled' }, 'deleted').expect(
      200,
    );
    expect(await canUseWorkflows(orgId)).toBe(false);
    expect(await access.execute({ organizationId: orgId })).toMatchObject({
      hasAccess: false,
      reason: 'canceled',
    });
  });

  it('invoice.payment_succeeded before the subscription is linked: 503 so Stripe retries, then recorded once', async () => {
    const { organization, subscription, workflows } =
      await trialOrgWithWorkflows();
    // Stripe already knows the subscription and bills it...
    const early = buildStripeSubscription({ status: 'active' });
    const paid = invoice(early.id, 'paid');
    const payload = event('invoice.payment_succeeded', paid);

    // ...but the activate request has not saved the link yet
    await deliver(payload).expect(503);
    await deliver(event('customer.subscription.created', early)).expect(200); // unknown subscription: acknowledged, nothing to do
    expect(
      await Payment.count({ where: { subscriptionId: subscription.id } }),
    ).toBe(0);

    stripe.subscriptions.create.mockResolvedValueOnce(early);
    stripeState.set(early.id, early);
    await module.get(CreateStripeSubscriptionUseCase).execute({
      organizationId: organization.id,
      paymentMethodId: 'pm_card_visa',
    });

    // Stripe's retries (twice, e.g. an overlapping delivery)
    await deliver(payload).expect(200);
    await deliver(payload).expect(200);

    const payments = await Payment.findAll({
      where: { subscriptionId: subscription.id },
    });
    expect(payments).toHaveLength(1);
    expect(payments[0].status).toBe(PaymentStatus.PAID);
    expect(await canUseWorkflows(organization.id)).toBe(true);
    expect(workflows.slug).toBe('document-workflows');
  });

  describe('webhook robustness', () => {
    const linkedOrg = async () => {
      const { organization, subscription, workflows } =
        await trialOrgWithWorkflows();
      const stripeSubId = await activate(
        organization.id,
        workflows.stripePriceId!,
      );
      await stripeUpdates(stripeSubId, { status: 'active' }).expect(200);
      return { organization, subscription, stripeSubId };
    };

    it('rejects a forged or tampered event with 400 and changes nothing', async () => {
      const { subscription, stripeSubId } = await linkedOrg();
      stripeState.set(stripeSubId, {
        ...stripeState.get(stripeSubId)!,
        status: 'canceled',
      } as Stripe.Subscription);
      const payload = event(
        'customer.subscription.deleted',
        stripeState.get(stripeSubId),
      );

      // signed with another secret
      const forged = realStripe.webhooks.generateTestHeaderString({
        payload,
        secret: 'whsec_attacker',
      });
      await deliver(payload, forged).expect(400);
      // valid signature, but for another body
      const signedOther = realStripe.webhooks.generateTestHeaderString({
        payload: event('ping', {}),
        secret: webhookSecret,
      });
      await deliver(payload, signedOther).expect(400);
      // no signature at all
      await request(app.getHttpServer())
        .post('/stripe/webhook')
        .set('content-type', 'application/json')
        .send(payload)
        .expect(400);

      expect((await reloadSubscription(subscription.id))!.status).toBe(
        SubscriptionStatus.ACTIVE,
      );
    });

    it('acknowledges event types it does not handle', async () => {
      await deliver(event('customer.created', { id: uniqueId('cus') })).expect(
        200,
        { received: true },
      );
    });

    it('acknowledges invoices that belong to no subscription (one-off invoices)', async () => {
      const oneOff = { ...invoice('x', 'paid'), lines: { data: [{}] } };
      await deliver(event('invoice.payment_succeeded', oneOff)).expect(200);
    });

    it('answers 5xx (Stripe retries) when Stripe cannot be reached during sync, and applies the retry', async () => {
      const { subscription, stripeSubId } = await linkedOrg();
      const payload = event(
        'customer.subscription.updated',
        stripeState.get(stripeSubId),
      );
      stripeState.set(stripeSubId, {
        ...stripeState.get(stripeSubId)!,
        status: 'past_due',
      } as Stripe.Subscription);
      stripe.subscriptions.retrieve.mockRejectedValueOnce(
        stripeError('api_connection_error', 'ECONNRESET'),
      );

      const failed = await deliver(payload);
      expect(failed.status).toBeGreaterThanOrEqual(500);
      expect((await reloadSubscription(subscription.id))!.status).toBe(
        SubscriptionStatus.ACTIVE,
      );

      await deliver(payload).expect(200);
      expect((await reloadSubscription(subscription.id))!.status).toBe(
        SubscriptionStatus.PAST_DUE,
      );
    });

    it('events delivered out of order converge on the state Stripe has now', async () => {
      const { subscription, stripeSubId } = await linkedOrg();
      const pastDue = {
        ...stripeState.get(stripeSubId)!,
        status: 'past_due',
      };
      // Stripe is active again; the old past_due event arrives late
      await deliver(event('customer.subscription.updated', pastDue)).expect(
        200,
      );

      expect((await reloadSubscription(subscription.id))!.status).toBe(
        SubscriptionStatus.ACTIVE,
      );
    });

    it('invoice.payment_failed records the payment as FAILED; the paid retry makes it PAID', async () => {
      const { subscription, stripeSubId } = await linkedOrg();
      const renewal = invoice(stripeSubId, 'open'); // Stripe will retry it
      const paymentOf = () =>
        Payment.findOne({
          where: {
            subscriptionId: subscription.id,
            providerPaymentId: renewal.id,
          },
        });

      await deliver(event('invoice.payment_failed', renewal)).expect(200);
      expect((await paymentOf())!.status).toBe(PaymentStatus.FAILED);

      // Redelivered: still FAILED, still one row
      await deliver(event('invoice.payment_failed', renewal)).expect(200);
      expect(
        await Payment.count({
          where: {
            subscriptionId: subscription.id,
            providerPaymentId: renewal.id,
          },
        }),
      ).toBe(1);
      expect((await paymentOf())!.status).toBe(PaymentStatus.FAILED);

      const paid = {
        ...renewal,
        status: 'paid',
        amount_paid: 4990,
        status_transitions: { paid_at: 1_767_300_000 },
      };
      await deliver(event('invoice.payment_succeeded', paid)).expect(200);
      expect((await paymentOf())!.status).toBe(PaymentStatus.PAID);
    });

    it('a late invoice.payment_failed does not undo a paid invoice', async () => {
      const { subscription, stripeSubId } = await linkedOrg();
      const failedAttempt = invoice(stripeSubId, 'open');
      const paidLater = {
        ...failedAttempt,
        status: 'paid',
        amount_paid: 4990,
        status_transitions: { paid_at: 1_767_300_000 },
      };

      await deliver(event('invoice.payment_succeeded', paidLater)).expect(200);
      await deliver(event('invoice.payment_failed', failedAttempt)).expect(200);

      const payment = await Payment.findOne({
        where: {
          subscriptionId: subscription.id,
          providerPaymentId: failedAttempt.id,
        },
      });
      expect(payment!.status).toBe(PaymentStatus.PAID);
      expect(Number(payment!.amount)).toBe(49.9);
    });
  });
});
