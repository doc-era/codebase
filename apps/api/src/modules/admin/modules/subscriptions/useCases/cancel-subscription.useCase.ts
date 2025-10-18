import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Subscription from '../../../../../database/models/subscription.model';
import Organization from '../../../../../database/models/organization.model';
import Product from '../../../../../database/models/product.model';
import { SubscriptionStatus } from '../../../../../database/enums/SubscriptionStatus';

@Injectable()
export class CancelSubscriptionUseCase {
  constructor(
    @InjectModel(Subscription)
    private subscriptionModel: typeof Subscription,
  ) {}

  async execute(subscriptionId: string): Promise<Subscription> {
    const subscription = await this.subscriptionModel.findByPk(subscriptionId);

    if (!subscription) {
      throw new NotFoundException('Assinatura não encontrada');
    }

    await subscription.update({
      status: SubscriptionStatus.CANCELED,
      canceledAt: new Date(),
    });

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
}
