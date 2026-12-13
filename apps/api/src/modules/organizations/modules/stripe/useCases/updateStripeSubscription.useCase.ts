import { Injectable, Inject, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Stripe from 'stripe';
import Subscription from '../../../../../database/models/subscription.model';
import Product from '../../../../../database/models/product.model';
import SubscriptionProduct from '../../../../../database/models/subscription-product.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { AppException } from '../../../../../shared/i18n/app.exception';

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

    const { organizationId } = params;
    // A product listed twice must not be billed twice: the Stripe item check
    // below only sees the items the subscription had before this request.
    const productIdsToAdd = [...new Set(params.productIdsToAdd ?? [])];
    const productIdsToRemove = [...new Set(params.productIdsToRemove ?? [])];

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
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.subscriptions.notFound',
      );
    }

    if (localSubscription.paymentProvider !== PaymentProvider.STRIPE) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.stripe.mustBeActiveToModify',
      );
    }

    if (!localSubscription.providerSubscriptionId) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.stripe.stripeIdNotFound',
      );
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
    const findItemByPrice = (priceId: string | null) =>
      priceId
        ? subscriptionItems.find((item) => item.price.id === priceId)
        : undefined;

    // Stripe calls can't be rolled back with the DB transaction, so every step
    // checks Stripe's current state first. That makes retries safe and lets a
    // request heal a previous partial failure (item in Stripe but not in the DB).

    // Load every product involved and the subscription's active links once
    const requestedIds = [
      ...new Set([...productIdsToRemove, ...productIdsToAdd]),
    ];
    const [products, activeLinks] = await Promise.all([
      requestedIds.length
        ? this.productModel.findAll({
            where: { id: requestedIds },
            transaction,
          })
        : Promise.resolve([] as Product[]),
      requestedIds.length
        ? this.subscriptionProductModel.findAll({
            where: {
              subscriptionId: localSubscription.id,
              productId: requestedIds,
              removedAt: null,
            },
            transaction,
          })
        : Promise.resolve([] as SubscriptionProduct[]),
    ]);
    const productsById = new Map(products.map((p) => [p.id, p]));
    const activeLinkByProductId = new Map(
      activeLinks.map((link) => [link.productId, link]),
    );

    // Validate every product to add before changing anything in Stripe
    for (const productId of productIdsToAdd) {
      const product = productsById.get(productId);

      if (!product) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.stripe.productNotFound',
          { id: productId },
        );
      }

      if (!product.stripePriceId) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.stripe.productNotSynced',
          { name: product.name },
        );
      }

      // A product no longer offered can't be subscribed to; organizations
      // that already have it keep it.
      if (!product.isAvailable && !activeLinkByProductId.has(product.id)) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.stripe.productUnavailable',
          { name: product.name },
        );
      }
    }

    // Remove products from Stripe subscription
    for (const productId of productIdsToRemove) {
      const product = productsById.get(productId);

      if (!product) {
        this.logger.warn(`Product ${productId} not found, skipping removal`);
        continue;
      }

      // Only the product's flat price here; metered prices are reconciled below
      const itemToRemove = findItemByPrice(product.stripePriceId);
      if (
        itemToRemove &&
        itemToRemove.price.recurring?.usage_type !== 'metered'
      ) {
        await this.stripeClient.subscriptionItems.del(itemToRemove.id);
        this.logger.log(
          `Removed product ${product.name} from Stripe subscription`,
        );
      }

      // Soft delete in local database (also when Stripe no longer had the item)
      const subscriptionProduct = activeLinkByProductId.get(product.id);

      if (subscriptionProduct) {
        subscriptionProduct.removedAt = new Date();
        await subscriptionProduct.save({ transaction });
        activeLinkByProductId.delete(product.id);
      }
    }

    // Add products to Stripe subscription
    for (const productId of productIdsToAdd) {
      const product = productsById.get(productId)!; // validated above

      if (findItemByPrice(product.stripePriceId)) {
        this.logger.warn(
          `Product ${product.name} is already on the Stripe subscription, only syncing locally`,
        );
      } else {
        await this.stripeClient.subscriptionItems.create({
          subscription: localSubscription.providerSubscriptionId,
          price: product.stripePriceId,
          quantity: 1,
        });
        this.logger.log(`Added product ${product.name} to Stripe subscription`);
      }

      if (!activeLinkByProductId.has(product.id)) {
        const created = await this.subscriptionProductModel.create(
          {
            subscriptionId: localSubscription.id,
            productId: product.id,
            quantity: 1,
            addedAt: new Date(),
            removedAt: null,
          },
          { transaction },
        );
        activeLinkByProductId.set(product.id, created);
      }
    }

    // Reconcile metered (usage-based) prices with the products now on the
    // subscription: each product may bring one (storage, OCR pages, signed
    // documents…), shared prices are added once, and metered items no active
    // product needs anymore are removed.
    const activeProducts = await this.subscriptionProductModel.findAll({
      where: { subscriptionId: localSubscription.id, removedAt: null },
      include: [{ model: Product }],
      transaction,
    });
    const neededMeteredPriceIds = new Set(
      activeProducts
        .map((sp) => sp.product?.storageMeteredPriceId)
        .filter((id): id is string => Boolean(id)),
    );

    for (const priceId of neededMeteredPriceIds) {
      if (!findItemByPrice(priceId)) {
        await this.stripeClient.subscriptionItems.create({
          subscription: localSubscription.providerSubscriptionId,
          price: priceId,
        });
        this.logger.log(`Added metered price to subscription: ${priceId}`);
      }
    }

    for (const item of subscriptionItems) {
      if (
        item.price.recurring?.usage_type === 'metered' &&
        !neededMeteredPriceIds.has(item.price.id)
      ) {
        await this.stripeClient.subscriptionItems.del(item.id);
        this.logger.log(
          `Removed metered price no longer needed: ${item.price.id}`,
        );
      }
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
        transaction,
      },
    );

    return {
      subscription: updatedLocalSubscription!,
      stripeSubscription: updatedStripeSubscription,
    };
  }
}
