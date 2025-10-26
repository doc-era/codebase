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
import SubscriptionProduct from '../../../../../database/models/subscription-product.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';

type StripeSubscription = Stripe.Subscription;

type Params = {
  organizationId: string;
  productIdsToAdd?: string[];
  productIdsToRemove?: string[];
};

type Response = {
  subscription: Subscription;
  stripeSubscription: StripeSubscription;
};

@Injectable()
export class UpdateStripeSubscriptionUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(UpdateStripeSubscriptionUseCase.name);

  constructor(
    @Inject('STRIPE_CLIENT') private readonly stripeClient: Stripe,
    @InjectModel(Subscription)
    private subscriptionModel: typeof Subscription,
    @InjectModel(Product)
    private productModel: typeof Product,
    @InjectModel(SubscriptionProduct)
    private subscriptionProductModel: typeof SubscriptionProduct,
    private sequelize: Sequelize,
  ) {}

  async execute(params: Params, transaction?: Transaction): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const {
      organizationId,
      productIdsToAdd = [],
      productIdsToRemove = [],
    } = params;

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
      ],
      transaction,
    });

    if (!localSubscription) {
      throw new NotFoundException('Assinatura não encontrada');
    }

    if (localSubscription.paymentProvider !== PaymentProvider.STRIPE) {
      throw new BadRequestException(
        'Assinatura deve estar ativa no Stripe para modificar produtos',
      );
    }

    if (!localSubscription.providerSubscriptionId) {
      throw new BadRequestException('ID da assinatura Stripe não encontrado');
    }

    // Fetch Stripe subscription
    const stripeSubscription: StripeSubscription =
      await this.stripeClient.subscriptions.retrieve(
        localSubscription.providerSubscriptionId,
        {
          expand: ['items.data.price.product'],
        },
      );

    const subscriptionItems = stripeSubscription.items.data;

    // Remove products from Stripe subscription
    for (const productId of productIdsToRemove) {
      const product = await this.productModel.findByPk(productId);

      if (!product || !product.stripePriceId) {
        this.logger.warn(
          `Product ${productId} not found or has no Stripe price, skipping removal`,
        );
        continue;
      }

      // Find subscription item with this price
      const itemToRemove = subscriptionItems.find(
        (item) => item.price.id === product.stripePriceId,
      );

      if (itemToRemove) {
        // IMPORTANT: Don't remove storage metered price items
        // Storage metered price is shared across all products
        if (
          itemToRemove.price.recurring?.usage_type === 'metered' &&
          itemToRemove.price.recurring?.meter !== null
        ) {
          this.logger.log(
            `Skipping removal of storage metered price: ${itemToRemove.price.id}`,
          );
          continue;
        }

        // Remove from Stripe
        await this.stripeClient.subscriptionItems.del(itemToRemove.id);
        this.logger.log(
          `Removed product ${product.name} from Stripe subscription`,
        );

        // Soft delete in local database
        const subscriptionProduct = await this.subscriptionProductModel.findOne(
          {
            where: {
              subscriptionId: localSubscription.id,
              productId: product.id,
              removedAt: null,
            },
          },
        );

        if (subscriptionProduct) {
          subscriptionProduct.removedAt = new Date();
          await subscriptionProduct.save();
        }
      }
    }

    // Check if storage metered price exists on subscription
    let hasStorageMeteredPrice = subscriptionItems.some(
      (item) =>
        item.price.recurring?.usage_type === 'metered' &&
        item.price.recurring?.meter !== null,
    );

    let storageMeteredPriceId: string | null = null;

    // Add products to Stripe subscription
    for (const productId of productIdsToAdd) {
      const product = await this.productModel.findByPk(productId);

      if (!product) {
        throw new NotFoundException(`Produto ${productId} não encontrado`);
      }

      if (!product.stripePriceId) {
        throw new BadRequestException(
          `Produto "${product.name}" não está sincronizado com o Stripe`,
        );
      }

      // Capture storage metered price ID if available
      if (product.storageMeteredPriceId && !storageMeteredPriceId) {
        storageMeteredPriceId = product.storageMeteredPriceId;
      }

      // Check if product is already on subscription
      const existingProduct = await this.subscriptionProductModel.findOne({
        where: {
          subscriptionId: localSubscription.id,
          productId: product.id,
          removedAt: null,
        },
      });

      if (existingProduct) {
        this.logger.warn(
          `Product ${product.name} is already on subscription, skipping`,
        );
        continue;
      }

      // Add to Stripe
      await this.stripeClient.subscriptionItems.create({
        subscription: localSubscription.providerSubscriptionId,
        price: product.stripePriceId,
        quantity: 1,
      });

      if (product.storageMeteredPriceId) {
        await this.stripeClient.subscriptionItems.create({
          subscription: localSubscription.providerSubscriptionId,
          price: product.storageMeteredPriceId,
          quantity: 1,
        });
      }

      this.logger.log(`Added product ${product.name} to Stripe subscription`);

      // Add to local database
      await this.subscriptionProductModel.create({
        subscriptionId: localSubscription.id,
        productId: product.id,
        quantity: 1,
        addedAt: new Date(),
        removedAt: null,
      });
    }

    // Add storage metered price if not already present
    if (!hasStorageMeteredPrice && storageMeteredPriceId) {
      await this.stripeClient.subscriptionItems.create({
        subscription: localSubscription.providerSubscriptionId,
        price: storageMeteredPriceId,
      });
      this.logger.log(
        `Added storage metered price to subscription: ${storageMeteredPriceId}`,
      );
    }

    // Fetch updated Stripe subscription
    const updatedStripeSubscription: StripeSubscription =
      await this.stripeClient.subscriptions.retrieve(
        localSubscription.providerSubscriptionId,
      );

    // Reload local subscription with updated products
    const updatedLocalSubscription = await this.subscriptionModel.findByPk(
      localSubscription.id,
      {
        include: [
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

    return {
      subscription: updatedLocalSubscription!,
      stripeSubscription: updatedStripeSubscription,
    };
  }
}
