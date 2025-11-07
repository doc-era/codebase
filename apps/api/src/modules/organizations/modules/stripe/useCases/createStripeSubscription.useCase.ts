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
import Product from '../../../../../database/models/product.model';
import Organization from '../../../../../database/models/organization.model';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import User from '../../../../../database/models/user.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';
import { SubscriptionStatus } from '../../../../../database/enums/SubscriptionStatus';

type StripeSubscription = Stripe.Subscription;

type Params = {
  organizationId: string;
  paymentMethodId: string;
};

type Response = {
  subscription: Subscription;
  stripeSubscription: StripeSubscription;
};

@Injectable()
export class CreateStripeSubscriptionUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(CreateStripeSubscriptionUseCase.name);

  constructor(
    @Inject('STRIPE_CLIENT') private readonly stripeClient: Stripe,
    @InjectModel(Subscription)
    private subscriptionModel: typeof Subscription,
  ) {}

  async execute(params: Params): Promise<Response> {
    const { organizationId, paymentMethodId } = params;

    // Find local subscription
    const localSubscription = await this.subscriptionModel.findOne({
      where: { organizationId },
      include: [
        {
          model: Product,
          through: {
            where: { removedAt: null },
          },
        },
        {
          model: Organization,
          include: [
            {
              model: OrganizationMember,
              as: 'members',
              limit: 1,
              include: [
                {
                  model: User,
                },
              ],
            },
          ],
        },
      ],
    });

    if (!localSubscription) {
      throw new NotFoundException('Assinatura não encontrada');
    }

    if (localSubscription.paymentProvider === PaymentProvider.STRIPE) {
      throw new BadRequestException('Assinatura já está ativa no Stripe');
    }

    if (
      !localSubscription.products ||
      localSubscription.products.length === 0
    ) {
      throw new BadRequestException(
        'Assinatura deve ter pelo menos um produto',
      );
    }

    const organization = localSubscription.organization;
    if (!organization) {
      throw new NotFoundException('Organização não encontrada');
    }

    // Get organization owner/admin email for Stripe customer
    const ownerMember = organization.members?.[0];
    const customerEmail =
      ownerMember?.user?.email || `org-${organizationId}@example.com`;

    // Create or retrieve Stripe customer
    let stripeCustomerId = localSubscription.stripeCustomerId;

    if (!stripeCustomerId) {
      const stripeCustomer = await this.stripeClient.customers.create({
        email: customerEmail,
        name: organization.name,
        tax_id_data: [
          {
            type: this.getTaxIdType(organization.document),
            value: organization.document,
          },
        ],
        metadata: {
          organizationId: organization.id,
        },
      });

      stripeCustomerId = stripeCustomer.id;
      this.logger.log(`Created Stripe customer: ${stripeCustomerId}`);
    }

    // Attach payment method to customer
    await this.stripeClient.paymentMethods.attach(paymentMethodId, {
      customer: stripeCustomerId,
    });

    // Set as default payment method
    await this.stripeClient.customers.update(stripeCustomerId, {
      invoice_settings: {
        default_payment_method: paymentMethodId,
      },
    });

    this.logger.log(`Attached payment method to customer: ${stripeCustomerId}`);

    // Calculate trial end date
    const now = new Date();
    const trialEnd = localSubscription.trialEndsAt;
    let trialEndTimestamp: number | undefined;

    if (trialEnd && trialEnd > now) {
      trialEndTimestamp = Math.floor(trialEnd.getTime() / 1000);
      const remainingDays = Math.ceil(
        (trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
      );
      this.logger.log(`Setting trial period: ${remainingDays} days remaining`);
    }

    // Prepare subscription items from local products
    const subscriptionItems: Stripe.SubscriptionCreateParams.Item[] = [];
    let storageMeteredPriceId: string | null = null;

    for (const product of localSubscription.products) {
      if (!product.stripePriceId) {
        throw new BadRequestException(
          `Produto "${product.name}" não está sincronizado com o Stripe`,
        );
      }

      // Add the product's flat rate price
      subscriptionItems.push({
        price: product.stripePriceId,
        quantity: 1,
      });

      // Capture storage metered price ID (same for all products)
      if (product.storageMeteredPriceId && !storageMeteredPriceId) {
        storageMeteredPriceId = product.storageMeteredPriceId;
      }
    }

    // Add storage metered price if available
    if (storageMeteredPriceId) {
      subscriptionItems.push({
        price: storageMeteredPriceId,
      });
      this.logger.log(
        `Added storage metered price to subscription: ${storageMeteredPriceId}`,
      );
    } else {
      this.logger.warn(
        'No storage metered price found for subscription. Storage billing will not be applied.',
      );
    }

    // Create Stripe subscription
    const stripeSubscription: StripeSubscription =
      await this.stripeClient.subscriptions.create({
        customer: stripeCustomerId,
        items: subscriptionItems,
        trial_end: trialEndTimestamp,
        payment_behavior: 'default_incomplete',
        payment_settings: {
          payment_method_types: ['card'],
          save_default_payment_method: 'on_subscription',
        },
        expand: [
          'latest_invoice.payment_intent',
          'latest_invoice.confirmation_secret',
        ],
        metadata: {
          organizationId: organization.id,
          subscriptionId: localSubscription.id,
        },
      });

    this.logger.log(`Created Stripe subscription: ${stripeSubscription.id}`);

    // Update local subscription
    localSubscription.stripeCustomerId = stripeCustomerId;
    localSubscription.providerSubscriptionId = stripeSubscription.id;
    localSubscription.paymentProvider = PaymentProvider.STRIPE;
    localSubscription.status =
      stripeSubscription.status === 'trialing'
        ? SubscriptionStatus.TRIAL
        : SubscriptionStatus.ACTIVE;

    const currentPeriodStart = (stripeSubscription as any).current_period_start;
    if (currentPeriodStart) {
      localSubscription.currentPeriodStart = new Date(
        currentPeriodStart * 1000,
      );
    }

    const currentPeriodEnd = (stripeSubscription as any).current_period_end;
    if (currentPeriodEnd) {
      localSubscription.currentPeriodEnd = new Date(currentPeriodEnd * 1000);
    }

    await localSubscription.save();

    return {
      subscription: localSubscription,
      stripeSubscription,
    };
  }

  /**
   * Identifica se o documento é CPF ou CNPJ baseado no número de dígitos
   * CPF: 11 dígitos
   * CNPJ: 14 dígitos
   */
  private getTaxIdType(document: string): 'br_cpf' | 'br_cnpj' {
    if (!document) {
      throw new BadRequestException('Documento é obrigatório');
    }

    // Remove caracteres não numéricos para contar os dígitos
    const cleanDocument = document.replace(/\D/g, '');

    if (cleanDocument.length === 11) {
      return 'br_cpf';
    } else if (cleanDocument.length === 14) {
      return 'br_cnpj';
    }

    throw new BadRequestException(
      'Documento inválido. Deve ser um CPF (11 dígitos) ou CNPJ (14 dígitos)',
    );
  }
}
