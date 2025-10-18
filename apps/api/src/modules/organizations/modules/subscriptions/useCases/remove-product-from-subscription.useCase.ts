import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Subscription from '../../../../../database/models/subscription.model';
import Product from '../../../../../database/models/product.model';
import SubscriptionProduct from '../../../../../database/models/subscription-product.model';

@Injectable()
export class RemoveProductFromSubscriptionUseCase {
  constructor(
    @InjectModel(Subscription)
    private subscriptionModel: typeof Subscription,
    @InjectModel(SubscriptionProduct)
    private subscriptionProductModel: typeof SubscriptionProduct,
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

    // Soft delete: set removedAt
    subscriptionProduct.removedAt = new Date();
    await subscriptionProduct.save();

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
