import Stripe from 'stripe';
import Subscription from '../../../../../database/models/subscription.model';
import { SubscriptionStatus } from '../../../../../database/enums/SubscriptionStatus';

/**
 * Local status for each Stripe subscription status. `incomplete` (first
 * payment not made yet, `payment_behavior: default_incomplete`) grants no
 * access: it becomes ACTIVE once the first invoice is paid.
 */
export const STRIPE_STATUS_MAP: Record<
  Stripe.Subscription.Status,
  SubscriptionStatus
> = {
  incomplete: SubscriptionStatus.PAST_DUE,
  incomplete_expired: SubscriptionStatus.CANCELED,
  trialing: SubscriptionStatus.TRIAL,
  active: SubscriptionStatus.ACTIVE,
  past_due: SubscriptionStatus.PAST_DUE,
  canceled: SubscriptionStatus.CANCELED,
  unpaid: SubscriptionStatus.PAST_DUE,
  paused: SubscriptionStatus.PAUSED,
};

/** Stripe statuses after which the subscription can never bill again. */
export const isStripeSubscriptionEnded = (status: Stripe.Subscription.Status) =>
  status === 'canceled' || status === 'incomplete_expired';

/**
 * Mirrors a Stripe subscription onto the local row (not saved). Shared by the
 * webhook sync and by actions that change the subscription in Stripe, so both
 * leave the row in the same state.
 */
export const applyStripeSubscription = (
  localSubscription: Subscription,
  stripeSubscription: Stripe.Subscription,
): void => {
  localSubscription.status =
    STRIPE_STATUS_MAP[stripeSubscription.status] || SubscriptionStatus.ACTIVE;

  // Since API 2025-03-31 the billing period lives on the subscription items
  const firstItem = stripeSubscription.items?.data?.[0];
  const currentPeriodStart = firstItem?.current_period_start;
  if (currentPeriodStart && typeof currentPeriodStart === 'number') {
    localSubscription.currentPeriodStart = new Date(currentPeriodStart * 1000);
  }

  const currentPeriodEnd = firstItem?.current_period_end;
  if (currentPeriodEnd && typeof currentPeriodEnd === 'number') {
    localSubscription.currentPeriodEnd = new Date(currentPeriodEnd * 1000);
  }

  const trialEnd = stripeSubscription.trial_end;
  if (trialEnd && typeof trialEnd === 'number') {
    localSubscription.trialEndsAt = new Date(trialEnd * 1000);
  }

  // Mirror Stripe both ways: canceled_at goes back to null when a pending
  // cancellation is undone, and the web reads a non-null canceledAt as
  // "cancellation pending".
  const canceledAt = stripeSubscription.canceled_at;
  localSubscription.canceledAt =
    typeof canceledAt === 'number' ? new Date(canceledAt * 1000) : null;
};
