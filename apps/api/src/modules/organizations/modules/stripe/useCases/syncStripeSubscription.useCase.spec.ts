import { TestingModule } from '@nestjs/testing';
import Stripe from 'stripe';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import {
  buildStripeSubscription,
  createOrgWithSubscription,
  reloadSubscription,
  stripeError,
  stripeLinkedSubscription,
} from '../../../../../../tests/helpers/billing';
import { SubscriptionStatus } from '../../../../../database/enums/SubscriptionStatus';
import { SyncStripeSubscriptionUseCase } from './syncStripeSubscription.useCase';

const toDate = (seconds: number) => new Date(seconds * 1000);

describe('SyncStripeSubscriptionUseCase', () => {
  let module: TestingModule;
  let useCase: SyncStripeSubscriptionUseCase;
  const stripe = { subscriptions: { retrieve: jest.fn() } };

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [SyncStripeSubscriptionUseCase],
    })
      .overrideProvider('STRIPE_CLIENT')
      .useValue(stripe)
      .compile();

    useCase = module.get(SyncStripeSubscriptionUseCase);
  });

  afterAll(() => module.close());

  beforeEach(() => jest.resetAllMocks());

  const linkedOrg = (status = SubscriptionStatus.ACTIVE) =>
    createOrgWithSubscription({
      subscription: stripeLinkedSubscription({ status }),
    });

  const stripeHas = (id: string, overrides: Record<string, unknown> = {}) => {
    const sub = buildStripeSubscription({
      id,
      items: [{ priceId: 'price_plan' }],
      ...overrides,
    });
    stripe.subscriptions.retrieve.mockResolvedValue(sub);
    return sub;
  };

  it.each<[Stripe.Subscription.Status, SubscriptionStatus]>([
    ['trialing', SubscriptionStatus.TRIAL],
    ['active', SubscriptionStatus.ACTIVE],
    ['past_due', SubscriptionStatus.PAST_DUE],
    ['unpaid', SubscriptionStatus.PAST_DUE],
    ['incomplete', SubscriptionStatus.PAST_DUE], // first payment pending: no access
    ['canceled', SubscriptionStatus.CANCELED],
    ['incomplete_expired', SubscriptionStatus.CANCELED],
    ['paused', SubscriptionStatus.PAUSED],
  ])('maps Stripe %s to local %s', async (stripeStatus, localStatus) => {
    const { subscription } = await linkedOrg();
    stripeHas(subscription.providerSubscriptionId!, { status: stripeStatus });

    await useCase.execute({
      stripeSubscriptionId: subscription.providerSubscriptionId!,
    });

    expect((await reloadSubscription(subscription.id))!.status).toBe(
      localStatus,
    );
  });

  it('copies the billing period (from the items), trial end and cancellation', async () => {
    const { subscription } = await linkedOrg(SubscriptionStatus.TRIAL);
    const sub = stripeHas(subscription.providerSubscriptionId!, {
      status: 'active',
      trial_end: 1_767_225_000,
      canceled_at: 1_768_000_000,
      cancel_at_period_end: true,
    });

    await useCase.execute({
      stripeSubscriptionId: subscription.providerSubscriptionId!,
      webhookSubscription: sub,
    });

    const local = await reloadSubscription(subscription.id);
    expect(local).toMatchObject({
      status: SubscriptionStatus.ACTIVE,
      currentPeriodStart: toDate(sub.items.data[0].current_period_start),
      currentPeriodEnd: toDate(sub.items.data[0].current_period_end),
      trialEndsAt: toDate(1_767_225_000),
      canceledAt: toDate(1_768_000_000),
    });
  });

  it('clears canceledAt when a pending cancellation is undone in Stripe', async () => {
    const { subscription } = await linkedOrg();
    stripeHas(subscription.providerSubscriptionId!, {
      canceled_at: 1_768_000_000,
      cancel_at_period_end: true,
    });
    await useCase.execute({
      stripeSubscriptionId: subscription.providerSubscriptionId!,
    });

    stripeHas(subscription.providerSubscriptionId!, {
      canceled_at: null,
      cancel_at_period_end: false,
    });
    await useCase.execute({
      stripeSubscriptionId: subscription.providerSubscriptionId!,
    });

    expect((await reloadSubscription(subscription.id))!.canceledAt).toBeNull();
  });

  it('reads the current state from Stripe, not the (possibly stale) event payload', async () => {
    const { subscription } = await linkedOrg();
    // An old "past_due" event delivered after the subscription recovered
    const staleEvent = buildStripeSubscription({
      id: subscription.providerSubscriptionId!,
      status: 'past_due',
    });
    stripeHas(subscription.providerSubscriptionId!, { status: 'active' });

    await useCase.execute({
      stripeSubscriptionId: subscription.providerSubscriptionId!,
      webhookSubscription: staleEvent,
    });

    expect((await reloadSubscription(subscription.id))!.status).toBe(
      SubscriptionStatus.ACTIVE,
    );
  });

  it('is idempotent: syncing twice gives the same row', async () => {
    const { subscription } = await linkedOrg();
    stripeHas(subscription.providerSubscriptionId!, { status: 'past_due' });
    const params = {
      stripeSubscriptionId: subscription.providerSubscriptionId!,
    };

    await useCase.execute(params);
    const first = await reloadSubscription(subscription.id);
    await useCase.execute(params);
    const second = await reloadSubscription(subscription.id);

    expect({ ...second, updatedAt: null }).toEqual({
      ...first,
      updatedAt: null,
    });
  });

  it('404s for a Stripe subscription with no local row (not created by Doc Era)', async () => {
    await expect(
      useCase.execute({ stripeSubscriptionId: 'sub_unknown_to_docera' }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.stripe.localSubscriptionNotFound',
    });
    expect(stripe.subscriptions.retrieve).not.toHaveBeenCalled();
  });

  it('leaves the row untouched when Stripe cannot be reached', async () => {
    const { subscription } = await linkedOrg(SubscriptionStatus.ACTIVE);
    stripe.subscriptions.retrieve.mockRejectedValue(
      stripeError('api_connection_error', 'ECONNRESET'),
    );

    await expect(
      useCase.execute({
        stripeSubscriptionId: subscription.providerSubscriptionId!,
      }),
    ).rejects.toThrow('ECONNRESET');
    expect((await reloadSubscription(subscription.id))!.status).toBe(
      SubscriptionStatus.ACTIVE,
    );
  });

  it('only updates the subscription the event is about', async () => {
    const target = await linkedOrg();
    const other = await linkedOrg();
    stripeHas(target.subscription.providerSubscriptionId!, {
      status: 'canceled',
    });

    await useCase.execute({
      stripeSubscriptionId: target.subscription.providerSubscriptionId!,
    });

    expect((await reloadSubscription(other.subscription.id))!.status).toBe(
      SubscriptionStatus.ACTIVE,
    );
  });
});
