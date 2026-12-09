import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Stripe from 'stripe';
import Subscription from '../../../../../database/models/subscription.model';
import Organization from '../../../../../database/models/organization.model';
import Product from '../../../../../database/models/product.model';
import { SubscriptionStatus } from '../../../../../database/enums/SubscriptionStatus';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';
import {
  applyStripeSubscription,
  isStripeSubscriptionEnded,
} from '../../../../organizations/modules/stripe/utils/apply-stripe-subscription';

/**
 * Admin cancel: ends the subscription now.
 *
 * A Stripe subscription is canceled in Stripe first, immediately, with
 * Stripe's defaults made explicit: no proration credit for the unused part of
 * the period and no final invoice for usage not yet invoiced. The local row
 * then mirrors what Stripe returned, exactly as the
 * `customer.subscription.deleted` webhook would (so that webhook, arriving
 * later, changes nothing). If Stripe fails, the local row is left untouched.
 *
 * A subscription not billed through Stripe (e.g. a trial) is only canceled
 * locally.
 */
@Injectable()
export class CancelSubscriptionUseCase {
  private readonly logger = new Logger(CancelSubscriptionUseCase.name);

  constructor(
    @InjectModel(Subscription)
    private subscriptionModel: typeof Subscription,
    @Inject('STRIPE_CLIENT') private readonly stripeClient: Stripe,
  ) {}

  async execute(subscriptionId: string): Promise<Subscription> {
    const subscription = await this.subscriptionModel.findByPk(subscriptionId);

    if (!subscription) {
      throw new NotFoundException('Assinatura não encontrada');
    }

    if (
      subscription.paymentProvider === PaymentProvider.STRIPE &&
      subscription.providerSubscriptionId
    ) {
      const stripeSubscription = await this.cancelInStripe(
        subscription.providerSubscriptionId,
      );
      applyStripeSubscription(subscription, stripeSubscription);
      await subscription.save();
    } else {
      await subscription.update({
        status: SubscriptionStatus.CANCELED,
        canceledAt: new Date(),
      });
    }

    // Reload with relations
    const updatedSubscription = await this.subscriptionModel.findByPk(
      subscriptionId,
      {
        include: [
          {
            model: Organization,
            attributes: ['id', 'name', 'isActive'],
          },
          {
            model: Product,
            through: {
              where: { removedAt: null },
              attributes: ['id', 'quantity', 'addedAt'],
            },
          },
        ],
      },
    );

    return updatedSubscription!;
  }

  private async cancelInStripe(
    stripeSubscriptionId: string,
  ): Promise<Stripe.Subscription> {
    try {
      const canceled = await this.stripeClient.subscriptions.cancel(
        stripeSubscriptionId,
        { invoice_now: false, prorate: false },
      );
      this.logger.log(
        `Canceled Stripe subscription ${stripeSubscriptionId} (admin)`,
      );
      return canceled;
    } catch (error) {
      // Already ended in Stripe (e.g. canceled from the Stripe dashboard):
      // nothing left to cancel, just mirror it.
      const current = await this.stripeClient.subscriptions
        .retrieve(stripeSubscriptionId)
        .catch(() => null);
      if (current && isStripeSubscriptionEnded(current.status)) {
        return current;
      }

      this.logger.error(
        `Failed to cancel Stripe subscription ${stripeSubscriptionId}: ${error}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new BadRequestException(
        'Falha ao cancelar a assinatura no Stripe. Nada foi alterado; tente novamente.',
      );
    }
  }
}
