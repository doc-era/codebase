import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Subscription from '../../../../../database/models/subscription.model';
import Organization from '../../../../../database/models/organization.model';
import Product from '../../../../../database/models/product.model';
import Payment from '../../../../../database/models/payment.model';

@Injectable()
export class GetSubscriptionUseCase {
  constructor(
    @InjectModel(Subscription)
    private subscriptionModel: typeof Subscription,
  ) {}

  async execute(subscriptionId: string): Promise<Subscription> {
    const subscription = await this.subscriptionModel.findByPk(subscriptionId, {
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
        {
          model: Payment,
          limit: 10,
          order: [['createdAt', 'DESC']],
        },
      ],
    });

    if (!subscription) {
      throw new NotFoundException('Assinatura não encontrada');
    }

    return subscription;
  }
}
