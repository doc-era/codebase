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

    // Get customer to check default payment method
    const customer = await this.stripeClient.customers.retrieve(
      subscription.stripeCustomerId,
    );

    if (customer.deleted) {
      throw new NotFoundException('Cliente Stripe foi deletado');
    }

    const defaultPaymentMethod = (customer as Stripe.Customer).invoice_settings
      ?.default_payment_method;
    const defaultPaymentMethodId =
      typeof defaultPaymentMethod === 'string'
        ? defaultPaymentMethod
        : defaultPaymentMethod?.id || null;

    // Don't allow removing the default payment method
    if (paymentMethodId === defaultPaymentMethodId) {
      throw new BadRequestException(
        'Não é possível remover o método de pagamento padrão. Defina outro método como padrão antes de remover este.',
      );
    }

    // Check if this is the only payment method
    const paymentMethods = await this.stripeClient.paymentMethods.list({
      customer: subscription.stripeCustomerId,
      type: 'card',
    });

    if (paymentMethods.data.length <= 1) {
      throw new BadRequestException(
        'Não é possível remover o único método de pagamento. Adicione outro método antes de remover este.',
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
