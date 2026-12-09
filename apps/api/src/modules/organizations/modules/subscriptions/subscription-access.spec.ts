import { PaymentProvider } from '../../../../database/enums/PaymentProvider';
import { SubscriptionStatus } from '../../../../database/enums/SubscriptionStatus';
import { evaluateSubscriptionAccess } from './subscription-access';

describe('evaluateSubscriptionAccess', () => {
  const now = new Date('2026-12-09T12:00:00Z');
  const yesterday = new Date('2026-12-08T12:00:00Z');
  const tomorrow = new Date('2026-12-10T12:00:00Z');

  it.each([
    [
      'trial still running',
      { status: SubscriptionStatus.TRIAL, trialEndsAt: tomorrow },
      { hasAccess: true, reason: 'trial' },
    ],
    [
      'free trial over → expired (read-only)',
      { status: SubscriptionStatus.TRIAL, trialEndsAt: yesterday },
      { hasAccess: false, reason: 'expired' },
    ],
    [
      'trial ending exactly now → expired',
      { status: SubscriptionStatus.TRIAL, trialEndsAt: now },
      { hasAccess: false, reason: 'expired' },
    ],
    [
      'trial without an end date',
      { status: SubscriptionStatus.TRIAL, trialEndsAt: null },
      { hasAccess: true, reason: 'trial' },
    ],
    [
      'Stripe trial past its end (Stripe moves it on, via webhook)',
      {
        status: SubscriptionStatus.TRIAL,
        trialEndsAt: yesterday,
        paymentProvider: PaymentProvider.STRIPE,
      },
      { hasAccess: true, reason: 'trial' },
    ],
    [
      'active',
      { status: SubscriptionStatus.ACTIVE, trialEndsAt: yesterday },
      { hasAccess: true, reason: 'active' },
    ],
    [
      'canceled',
      { status: SubscriptionStatus.CANCELED },
      { hasAccess: false, reason: 'canceled' },
    ],
    [
      'past due',
      { status: SubscriptionStatus.PAST_DUE },
      { hasAccess: false, reason: 'past_due' },
    ],
    [
      'paused',
      { status: SubscriptionStatus.PAUSED },
      { hasAccess: false, reason: 'paused' },
    ],
  ])('%s', (_label, subscription, expected) => {
    expect(
      evaluateSubscriptionAccess(
        {
          trialEndsAt: null,
          paymentProvider: null,
          ...subscription,
        },
        now,
      ),
    ).toEqual(expected);
  });
});
