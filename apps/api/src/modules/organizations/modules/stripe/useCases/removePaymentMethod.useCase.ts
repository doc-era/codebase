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
export class RemovePaymentMethodUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(RemovePaymentMethodUseCase.name);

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

    // Get customer to check default payment method
    const customer = await this.stripeClient.customers.retrieve(
      subscription.stripeCustomerId,
    );

    if (customer.deleted) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.stripe.customerDeleted',
      );
    }

    const defaultPaymentMethod = (customer as Stripe.Customer).invoice_settings
      ?.default_payment_method;
    const defaultPaymentMethodId =
      typeof defaultPaymentMethod === 'string'
        ? defaultPaymentMethod
        : defaultPaymentMethod?.id || null;

    // Don't allow removing the default payment method
    if (paymentMethodId === defaultPaymentMethodId) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.stripe.cannotRemoveDefaultPaymentMethod',
      );
    }

    // Check if this is the only payment method
    const paymentMethods = await this.stripeClient.paymentMethods.list({
      customer: subscription.stripeCustomerId,
      type: 'card',
    });

    if (paymentMethods.data.length <= 1) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.stripe.cannotRemoveOnlyPaymentMethod',
      );
    }

    // Detach payment method
    await this.stripeClient.paymentMethods.detach(paymentMethodId);

    this.logger.log(
      `Detached payment method ${paymentMethodId} from customer ${subscription.stripeCustomerId}`,
    );

    return {
      success: true,
      paymentMethodId,
    };
  }
}
