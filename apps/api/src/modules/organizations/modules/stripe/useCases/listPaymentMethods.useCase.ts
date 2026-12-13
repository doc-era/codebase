import { Injectable, Inject, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Stripe from 'stripe';
import Subscription from '../../../../../database/models/subscription.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';
import { AppException } from '../../../../../shared/i18n/app.exception';

type Params = {
  organizationId: string;
};

type PaymentMethodInfo = {
  id: string;
  type: string;
  card: {
    brand: string;
    last4: string;
    expMonth: number;
    expYear: number;
  };
  isDefault: boolean;
};

type Response = {
  paymentMethods: PaymentMethodInfo[];
  defaultPaymentMethodId: string | null;
};

@Injectable()
export class ListPaymentMethodsUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(ListPaymentMethodsUseCase.name);

  constructor(
    @Inject('STRIPE_CLIENT') private readonly stripeClient: Stripe,
    @InjectModel(Subscription)
    private subscriptionModel: typeof Subscription,
  ) {}

  async execute(params: Params): Promise<Response> {
    const { organizationId } = params;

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

    // Get customer's default payment method
    const customer = await this.stripeClient.customers.retrieve(
      subscription.stripeCustomerId,
    );

    if (customer.deleted) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.stripe.customerDeleted',
      );
    }

    // Get default payment method ID
    const defaultPaymentMethod = (customer as Stripe.Customer).invoice_settings
      ?.default_payment_method;
    const defaultPaymentMethodId =
      typeof defaultPaymentMethod === 'string'
        ? defaultPaymentMethod
        : defaultPaymentMethod?.id || null;

    // List all payment methods for this customer
    const paymentMethods = await this.stripeClient.paymentMethods.list({
      customer: subscription.stripeCustomerId,
      type: 'card',
    });

    const paymentMethodsInfo: PaymentMethodInfo[] = paymentMethods.data.map(
      (pm) => ({
        id: pm.id,
        type: pm.type,
        card: {
          brand: pm.card?.brand || 'unknown',
          last4: pm.card?.last4 || '0000',
          expMonth: pm.card?.exp_month || 0,
          expYear: pm.card?.exp_year || 0,
        },
        isDefault: pm.id === defaultPaymentMethodId,
      }),
    );

    this.logger.debug(
      `Retrieved ${paymentMethodsInfo.length} payment methods for organization ${organizationId}`,
    );

    return {
      paymentMethods: paymentMethodsInfo,
      defaultPaymentMethodId,
    };
  }
}
