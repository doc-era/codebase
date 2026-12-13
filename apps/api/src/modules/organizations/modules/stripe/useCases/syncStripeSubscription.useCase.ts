import { Injectable, Inject, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Stripe from 'stripe';
import Subscription from '../../../../../database/models/subscription.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { applyStripeSubscription } from '../utils/apply-stripe-subscription';
import { AppException } from '../../../../../shared/i18n/app.exception';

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
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.stripe.localSubscriptionNotFound',
        { id: stripeSubscriptionId },
      );
    }

    // Fetch Stripe subscription
    const stripeSubscription: StripeSubscription =
      await this.stripeClient.subscriptions.retrieve(stripeSubscriptionId);

    applyStripeSubscription(localSubscription, stripeSubscription);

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
