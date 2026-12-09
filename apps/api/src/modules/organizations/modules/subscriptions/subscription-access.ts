import Subscription from '../../../../database/models/subscription.model';
import { SubscriptionStatus } from '../../../../database/enums/SubscriptionStatus';
import { PaymentProvider } from '../../../../database/enums/PaymentProvider';

export type SubscriptionAccessReason =
  | 'trial'
  | 'active'
  | 'expired'
  | 'canceled'
  | 'past_due'
  | 'paused';

export type SubscriptionAccess = {
  /** Full access. Without it the organization is read-only. */
  hasAccess: boolean;
  reason: SubscriptionAccessReason;
};

/**
 * Whether a free trial is over. Only trials not billed through Stripe: a
 * Stripe trial ends in Stripe, and the webhook moves the row to its next
 * status.
 */
export const isTrialExpired = (
  subscription: Pick<
    Subscription,
    'status' | 'trialEndsAt' | 'paymentProvider'
  >,
  now = new Date(),
): boolean =>
  subscription.status === SubscriptionStatus.TRIAL &&
  subscription.paymentProvider !== PaymentProvider.STRIPE &&
  !!subscription.trialEndsAt &&
  subscription.trialEndsAt.getTime() <= now.getTime();

/** Single source of truth for what a subscription status allows. */
export const evaluateSubscriptionAccess = (
  subscription: Pick<
    Subscription,
    'status' | 'trialEndsAt' | 'paymentProvider'
  >,
  now = new Date(),
): SubscriptionAccess => {
  switch (subscription.status) {
    case SubscriptionStatus.TRIAL:
      return isTrialExpired(subscription, now)
        ? { hasAccess: false, reason: 'expired' }
        : { hasAccess: true, reason: 'trial' };
    case SubscriptionStatus.ACTIVE:
      return { hasAccess: true, reason: 'active' };
    case SubscriptionStatus.CANCELED:
      return { hasAccess: false, reason: 'canceled' };
    case SubscriptionStatus.PAST_DUE:
      return { hasAccess: false, reason: 'past_due' };
    case SubscriptionStatus.PAUSED:
      return { hasAccess: false, reason: 'paused' };
    default:
      return { hasAccess: false, reason: 'expired' };
  }
};

/** pt-BR message for a write refused because the organization is read-only. */
export const readOnlyMessage = (reason: SubscriptionAccessReason): string => {
  switch (reason) {
    case 'expired':
      return 'Seu período de teste terminou. Ative sua assinatura para continuar editando.';
    case 'canceled':
      return 'A assinatura da organização foi cancelada. Reative a assinatura para continuar editando.';
    case 'past_due':
      return 'A assinatura da organização está com pagamento pendente. Regularize o pagamento para continuar editando.';
    case 'paused':
      return 'A assinatura da organização está pausada. Reative a assinatura para continuar editando.';
    default:
      return 'A assinatura da organização não permite alterações no momento.';
  }
};
