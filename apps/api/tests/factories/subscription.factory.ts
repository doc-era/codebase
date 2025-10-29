import Subscription, {
  SubscriptionAttributes,
} from '../../src/database/models/subscription.model';
import { SubscriptionStatus } from '../../src/database/enums/SubscriptionStatus';

export const buildSubscription = ({
  data,
}: {
  data?: Partial<SubscriptionAttributes>;
}) => {
  return Subscription.build({
    id: data?.id,
    organizationId: data?.organizationId!,
    status: data?.status || SubscriptionStatus.ACTIVE,
    paymentProvider: data?.paymentProvider || null,
    providerSubscriptionId: data?.providerSubscriptionId || null,
    stripeCustomerId: data?.stripeCustomerId || null,
    trialStartsAt: data?.trialStartsAt || null,
    trialEndsAt: data?.trialEndsAt || null,
    currentPeriodStart: data?.currentPeriodStart || null,
    currentPeriodEnd: data?.currentPeriodEnd || null,
    canceledAt: data?.canceledAt || null,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
};

export const createSubscription = async ({
  data,
}: {
  data?: Partial<SubscriptionAttributes>;
}): Promise<Subscription> => {
  return await buildSubscription({ data }).save();
};
