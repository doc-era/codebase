import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { QueryTypes } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import Stripe from 'stripe';
import Subscription from '../../../../../database/models/subscription.model';
import Product from '../../../../../database/models/product.model';
import Organization from '../../../../../database/models/organization.model';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import User from '../../../../../database/models/user.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';
import { SubscriptionStatus } from '../../../../../database/enums/SubscriptionStatus';
import {
  applyStripeSubscription,
  isStripeSubscriptionEnded,
} from '../utils/apply-stripe-subscription';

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
    private readonly sequelize: Sequelize,
  ) {}

  /**
   * One activation per organization at a time: a double click (or two tabs)
   * would otherwise both see the subscription as not activated and create
   * two Stripe subscriptions. The advisory lock lives in its own transaction
   * and only guards the run; the steps below still commit as they go (the
   * Stripe customer id must survive a later failure), so the second request
   * is refused right away instead of waiting for Stripe.
   */
  async execute(params: Params): Promise<Response> {
    return this.sequelize.transaction(async (lockTransaction) => {
      const [{ locked }] = await this.sequelize.query<{ locked: boolean }>(
        'SELECT pg_try_advisory_xact_lock(hashtext(:key)) AS locked',
        {
          replacements: { key: `stripe-activation:${params.organizationId}` },
          type: QueryTypes.SELECT,
          transaction: lockTransaction,
        },
      );

      if (!locked) {
        throw new ConflictException(
          'A ativação da assinatura já está em andamento',
        );
      }

      return this.activate(params);
    });
  }

  private async activate(params: Params): Promise<Response> {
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
      await this.assertPreviousStripeSubscriptionEnded(localSubscription);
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

      // Keep the customer even if a later step fails (declined card, network
      // error), so a retry reuses it instead of creating a duplicate customer.
      await localSubscription.update({ stripeCustomerId });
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

    // Prepare subscription items from local products: each product's flat
    // monthly price, plus its usage-based (metered) price if it has one
    // (storage for document management, OCR pages for document intelligence…).
    // Products may share a metered price; each one is added only once.
    const subscriptionItems: Stripe.SubscriptionCreateParams.Item[] = [];
    const meteredPriceIds = new Set<string>();

    for (const product of localSubscription.products) {
      if (!product.stripePriceId) {
        throw new BadRequestException(
          `Produto "${product.name}" não está sincronizado com o Stripe`,
        );
      }

      subscriptionItems.push({
        price: product.stripePriceId,
        quantity: 1,
      });

      if (product.storageMeteredPriceId) {
        meteredPriceIds.add(product.storageMeteredPriceId);
      }
    }

    for (const meteredPriceId of meteredPriceIds) {
      subscriptionItems.push({ price: meteredPriceId });
    }
    this.logger.log(
      `Metered prices on subscription: ${[...meteredPriceIds].join(', ') || 'none'}`,
    );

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
    // Same mapping as the webhook sync: `incomplete` (first payment pending)
    // grants no access until Stripe reports the invoice paid.
    applyStripeSubscription(localSubscription, stripeSubscription);

    await localSubscription.save();

    return {
      subscription: localSubscription,
      stripeSubscription,
    };
  }

  /**
   * An organization billed through Stripe activates again only after its
   * subscription ended (canceled, or incomplete_expired: first payment never
   * made), reusing its Stripe customer. Stripe is checked too, since the
   * local row alone is not proof: admin cancels used to be local only.
   */
  private async assertPreviousStripeSubscriptionEnded(
    localSubscription: Subscription,
  ): Promise<void> {
    if (localSubscription.status !== SubscriptionStatus.CANCELED) {
      throw new BadRequestException('Assinatura já está ativa no Stripe');
    }

    if (!localSubscription.providerSubscriptionId) return;

    let previous: StripeSubscription;
    try {
      previous = await this.stripeClient.subscriptions.retrieve(
        localSubscription.providerSubscriptionId,
      );
    } catch (error) {
      if ((error as { code?: string })?.code === 'resource_missing') return;
      throw error;
    }

    if (!isStripeSubscriptionEnded(previous.status)) {
      throw new BadRequestException(
        'A assinatura anterior ainda está ativa no Stripe. Entre em contato com o suporte.',
      );
    }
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
