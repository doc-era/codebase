import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Stripe from 'stripe';
import Subscription from '../../../../../database/models/subscription.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';

type Params = {
  organizationId: string;
  paymentMethodId: string;
  setAsDefault?: boolean;
};

type Response = {
  paymentMethod: Stripe.PaymentMethod;
  isDefault: boolean;
};

@Injectable()
export class AddPaymentMethodUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(AddPaymentMethodUseCase.name);

  constructor(
    @Inject('STRIPE_CLIENT') private readonly stripeClient: Stripe,
    @InjectModel(Subscription)
    private subscriptionModel: typeof Subscription,
  ) {}

  async execute(params: Params): Promise<Response> {
    const { organizationId, paymentMethodId, setAsDefault = false } = params;

    // Find subscription with Stripe customer
    const subscription = await this.subscriptionModel.findOne({
      where: { organizationId },
    });

    if (!subscription) {
      throw new NotFoundException('Assinatura não encontrada');
    }

    if (subscription.paymentProvider !== PaymentProvider.STRIPE) {
      throw new BadRequestException(
        'Assinatura não está usando Stripe como provedor',
      );
    }

    if (!subscription.stripeCustomerId) {
      throw new NotFoundException('Cliente Stripe não encontrado');
    }

    // Attach payment method to customer
    const paymentMethod = await this.stripeClient.paymentMethods.attach(
      paymentMethodId,
      {
        customer: subscription.stripeCustomerId,
      },
    );

    this.logger.log(
      `Attached payment method ${paymentMethodId} to customer ${subscription.stripeCustomerId}`,
    );

    // Set as default if requested
    if (setAsDefault) {
      await this.stripeClient.customers.update(subscription.stripeCustomerId, {
        invoice_settings: {
          default_payment_method: paymentMethodId,
        },
      });

      // Also update the subscription's default payment method if it exists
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
    }

    return {
      paymentMethod,
      isDefault: setAsDefault,
    };
  }
}

