import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Subscription from '../../../../../database/models/subscription.model';
import Product from '../../../../../database/models/product.model';
import SubscriptionProduct from '../../../../../database/models/subscription-product.model';
import { UpdateStripeSubscriptionUseCase } from '../../stripe/useCases/updateStripeSubscription.useCase';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';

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
  ) {}

  async execute(
    organizationId: string,
    productId: string,
  ): Promise<Subscription> {
    // Find subscription
    const subscription = await this.subscriptionModel.findOne({
      where: { organizationId },
    });

    if (!subscription) {
      throw new NotFoundException('Assinatura não encontrada');
    }

    // Find subscription product
    const subscriptionProduct = await this.subscriptionProductModel.findOne({
      where: {
        subscriptionId: subscription.id,
        productId,
        removedAt: null,
      },
    });

    if (!subscriptionProduct) {
      throw new NotFoundException('Produto não encontrado na assinatura');
    }

    // Soft delete: set removedAt in database
    subscriptionProduct.removedAt = new Date();
    await subscriptionProduct.save();

    // If subscription is using Stripe, update it there too
    if (
      subscription.paymentProvider === PaymentProvider.STRIPE &&
      subscription.providerSubscriptionId
    ) {
      this.logger.log(
        `Removing product ${productId} from Stripe subscription ${subscription.providerSubscriptionId}`,
      );

      try {
        await this.updateStripeSubscriptionUseCase.execute({
          organizationId,
          productIdsToAdd: [],
          productIdsToRemove: [productId],
        });

        this.logger.log(
          `Successfully removed product from Stripe subscription ${subscription.providerSubscriptionId}`,
        );
      } catch (error) {
        this.logger.error(
          `Failed to update Stripe subscription: ${error}`,
          error instanceof Error ? error.stack : undefined,
        );
        // Continue even if Stripe update fails - the local DB is already updated
        // The subscription can be synced later
      }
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
      },
    );

    return updatedSubscription!;
  }
}
