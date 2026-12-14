import { Injectable, Inject, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Stripe from 'stripe';
import Subscription from '../../../../../database/models/subscription.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';
import { AppException } from '../../../../../shared/i18n/app.exception';

type Params = {
  organizationId: string;
  paymentMethodId: string;
};

type Response = {
  success: boolean;
  paymentMethodId: string;
};

@Injectable()
export class SetDefaultPaymentMethodUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(SetDefaultPaymentMethodUseCase.name);

  constructor(
    @Inject('STRIPE_CLIENT') private readonly stripeClient: Stripe,
    @InjectModel(Subscription)
    private subscriptionModel: typeof Subscription,
  ) {}

  async execute(params: Params): Promise<Response> {
    const { organizationId, paymentMethodId } = params;

    // Find subscription with Stripe customer
    const subscription = await this.subscriptionModel.findOne({
      where: { organizationId },
    });

    if (!subscription) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.subscriptions.notFound',
      );
    }

    if (subscription.paymentProvider !== PaymentProvider.STRIPE) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.stripe.notStripeProvider',
      );
    }

    if (!subscription.stripeCustomerId) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.stripe.customerNotFound',
      );
    }

    // Verify payment method exists and belongs to customer
    const paymentMethod =
      await this.stripeClient.paymentMethods.retrieve(paymentMethodId);

    if (paymentMethod.customer !== subscription.stripeCustomerId) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.stripe.paymentMethodNotOwned',
      );
    }

    // Update customer's default payment method
    await this.stripeClient.customers.update(subscription.stripeCustomerId, {
      invoice_settings: {
        default_payment_method: paymentMethodId,
      },
    });

    // Update subscription's default payment method if it exists
    if (subscription.providerSubscriptionId) {
      await this.stripeClient.subscriptions.update(
        subscription.providerSubscriptionId,
        {
          default_payment_method: paymentMethodId,
        },
      );
    }

    this.logger.log(
      `Set payment method ${paymentMethodId} as default for customer ${subscription.stripeCustomerId}`,
    );

    return {
      success: true,
      paymentMethodId,
    };
  }
}
