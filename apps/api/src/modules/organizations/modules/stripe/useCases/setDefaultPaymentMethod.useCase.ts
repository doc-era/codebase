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

    // Verify payment method exists and belongs to customer
    const paymentMethod =
      await this.stripeClient.paymentMethods.retrieve(paymentMethodId);

    if (paymentMethod.customer !== subscription.stripeCustomerId) {
      throw new BadRequestException(
        'Método de pagamento não pertence a este cliente',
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

