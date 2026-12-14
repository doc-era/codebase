import { Injectable, Logger, Inject, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Stripe from 'stripe';
import Subscription from '../../../../../database/models/subscription.model';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';
import { AppException } from '../../../../../shared/i18n/app.exception';

interface Params {
  organizationId: string;
}

export interface CancelStripeSubscriptionResponse {
  subscription: Subscription;
  stripeSubscription: Stripe.Subscription;
}

@Injectable()
export class CancelStripeSubscriptionUseCase {
  private readonly logger = new Logger(CancelStripeSubscriptionUseCase.name);

  constructor(
    @Inject('STRIPE_CLIENT') private readonly stripeClient: Stripe,
    @InjectModel(Subscription)
    private readonly subscriptionModel: typeof Subscription,
  ) {}

  async execute(params: Params): Promise<CancelStripeSubscriptionResponse> {
    const { organizationId } = params;

    this.logger.log(
      `Canceling Stripe subscription for organization ${organizationId}`,
    );

    // Find local subscription
    const subscription = await this.subscriptionModel.findOne({
      where: {
        organizationId,
      },
    });

    if (!subscription) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.subscriptions.notFound',
      );
    }

    // Validate subscription is using Stripe
    if (subscription.paymentProvider !== PaymentProvider.STRIPE) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.stripe.notStripePaymentProvider',
      );
    }

    if (!subscription.providerSubscriptionId) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.stripe.missingStripeId',
      );
    }

    // Cancel subscription in Stripe with cancel_at_period_end
    try {
      const stripeSubscription = await this.stripeClient.subscriptions.update(
        subscription.providerSubscriptionId,
        {
          cancel_at_period_end: true,
        },
      );

      this.logger.log(
        `Successfully canceled Stripe subscription ${subscription.providerSubscriptionId}. Will end at period end.`,
      );

      // Note: We don't update the local database here
      // The webhook will handle the database update when Stripe confirms the cancellation

      return {
        subscription,
        stripeSubscription,
      };
    } catch (error) {
      this.logger.error(
        `Failed to cancel Stripe subscription: ${error}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.stripe.cancelFailed',
      );
    }
  }
}
