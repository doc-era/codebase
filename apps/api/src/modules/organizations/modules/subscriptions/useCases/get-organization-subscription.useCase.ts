import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Subscription from '../../../../../database/models/subscription.model';
import Product from '../../../../../database/models/product.model';

@Injectable()
export class GetOrganizationSubscriptionUseCase {
  constructor(
    @InjectModel(Subscription)
    private subscriptionModel: typeof Subscription,
  ) {}

  async execute(organizationId: string): Promise<Subscription> {
    const subscription = await this.subscriptionModel.findOne({
      where: { organizationId },
      include: [
        {
          model: Product,
          through: {
            where: { removedAt: null },
            attributes: ['id', 'quantity', 'addedAt'],
          },
        },
      ],
    });

    if (!subscription) {
      throw new NotFoundException('Assinatura não encontrada');
    }

    return subscription;
  }
}
