import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Subscription from '../../../../../database/models/subscription.model';
import Product from '../../../../../database/models/product.model';
import SubscriptionProduct from '../../../../../database/models/subscription-product.model';
import { UpdateStripeSubscriptionUseCase } from '../../stripe/useCases/updateStripeSubscription.useCase';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { AppException } from '../../../../../shared/i18n/app.exception';

@Injectable()
export class RemoveProductFromSubscriptionUseCase {
  private readonly logger = new Logger(
    RemoveProductFromSubscriptionUseCase.name,
  );

  constructor(
    @InjectModel(Subscription)
    private subscriptionModel: typeof Subscription,
    @InjectModel(SubscriptionProduct)
    private subscriptionProductModel: typeof SubscriptionProduct,
    private updateStripeSubscriptionUseCase: UpdateStripeSubscriptionUseCase,
    private sequelize: Sequelize,
  ) {}

  async execute(
    organizationId: string,
    productId: string,
    transaction?: Transaction,
  ): Promise<Subscription> {
    if (!transaction) {
      return this.sequelize.transaction((transaction) =>
        this.execute(organizationId, productId, transaction),
      );
    }

    // Find subscription
    const subscription = await this.subscriptionModel.findOne({
      where: { organizationId },
      transaction,
    });

    if (!subscription) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.subscriptions.notFound',
      );
    }

    // Find subscription product
    const subscriptionProduct = await this.subscriptionProductModel.findOne({
      where: {
        subscriptionId: subscription.id,
        productId,
        removedAt: null,
      },
      transaction,
    });

    if (!subscriptionProduct) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.subscriptions.productNotInSubscription',
      );
    }

    // Soft delete: set removedAt in database
    subscriptionProduct.removedAt = new Date();
    await subscriptionProduct.save({ transaction });

    // If subscription is using Stripe, update it there too, in the same
    // transaction: if Stripe fails the product stays (it is still billed).
    if (
      subscription.paymentProvider === PaymentProvider.STRIPE &&
      subscription.providerSubscriptionId
    ) {
      this.logger.log(
        `Removing product ${productId} from Stripe subscription ${subscription.providerSubscriptionId}`,
      );

      await this.updateStripeSubscriptionUseCase.execute(
        {
          organizationId,
          productIdsToAdd: [],
          productIdsToRemove: [productId],
        },
        transaction,
      );

      this.logger.log(
        `Successfully removed product from Stripe subscription ${subscription.providerSubscriptionId}`,
      );
    }

    // Reload subscription with products
    const updatedSubscription = await this.subscriptionModel.findByPk(
      subscription.id,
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

    return updatedSubscription!;
  }
}
