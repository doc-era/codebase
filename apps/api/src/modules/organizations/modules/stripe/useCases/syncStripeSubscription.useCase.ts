import { Injectable, Inject, NotFoundException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Stripe from 'stripe';
import Subscription from '../../../../../database/models/subscription.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { SubscriptionStatus } from '../../../../../database/enums/SubscriptionStatus';

type StripeSubscription = Stripe.Subscription;

type Params = {
  stripeSubscriptionId: string;
  webhookSubscription?: Stripe.Subscription;
};

type Response = {
  subscription: Subscription;
};

@Injectable()
export class SyncStripeSubscriptionUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(SyncStripeSubscriptionUseCase.name);

  constructor(
    @Inject('STRIPE_CLIENT') private readonly stripeClient: Stripe,
    @InjectModel(Subscription)
    private subscriptionModel: typeof Subscription,
  ) {}

  async execute(params: Params): Promise<Response> {
    const { stripeSubscriptionId } = params;

    // Find local subscription by Stripe subscription ID
    const localSubscription = await this.subscriptionModel.findOne({
      where: { providerSubscriptionId: stripeSubscriptionId },
    });

    if (!localSubscription) {
      throw new NotFoundException(
        `Assinatura local não encontrada para Stripe subscription ${stripeSubscriptionId}`,
      );
    }

    // Fetch Stripe subscription
    const stripeSubscription: StripeSubscription =
      await this.stripeClient.subscriptions.retrieve(stripeSubscriptionId);

    // Map Stripe status to local status
    const statusMap: Record<StripeSubscription['status'], SubscriptionStatus> =
      {
        incomplete: SubscriptionStatus.TRIAL,
        incomplete_expired: SubscriptionStatus.CANCELED,
        trialing: SubscriptionStatus.TRIAL,
        active: SubscriptionStatus.ACTIVE,
        past_due: SubscriptionStatus.PAST_DUE,
        canceled: SubscriptionStatus.CANCELED,
        unpaid: SubscriptionStatus.PAST_DUE,
        paused: SubscriptionStatus.PAUSED,
      };

    // Update local subscription with Stripe data
    localSubscription.status =
      statusMap[stripeSubscription.status] || SubscriptionStatus.ACTIVE;

    const currentPeriodStart =
      stripeSubscription.items.data[0]?.current_period_start;
    if (currentPeriodStart && typeof currentPeriodStart === 'number') {
      localSubscription.currentPeriodStart = new Date(
        currentPeriodStart * 1000,
      );
    }

    const currentPeriodEnd =
      stripeSubscription.items.data[0]?.current_period_end;
    if (currentPeriodEnd && typeof currentPeriodEnd === 'number') {
      localSubscription.currentPeriodEnd = new Date(currentPeriodEnd * 1000);
    }

    const trialEnd = (stripeSubscription as any).trial_end;
    if (trialEnd && typeof trialEnd === 'number') {
      localSubscription.trialEndsAt = new Date(trialEnd * 1000);
    }

    // Mirror Stripe both ways: canceled_at goes back to null when a pending
    // cancellation is undone, and the web reads a non-null canceledAt as
    // "cancellation pending".
    const canceledAt = stripeSubscription.canceled_at;
    localSubscription.canceledAt =
      typeof canceledAt === 'number' ? new Date(canceledAt * 1000) : null;

    // Log if subscription is set to cancel at period end
    const cancelAtPeriodEnd = params.webhookSubscription?.cancel_at_period_end;
    if (cancelAtPeriodEnd) {
      this.logger.log(
        `Subscription ${localSubscription.id} is set to cancel at period end (${localSubscription.currentPeriodEnd})`,
      );
    }

    await localSubscription.save();

    this.logger.log(
      `Synced subscription ${localSubscription.id} with Stripe status: ${stripeSubscription.status}`,
    );

    return {
      subscription: localSubscription,
    };
  }
}
