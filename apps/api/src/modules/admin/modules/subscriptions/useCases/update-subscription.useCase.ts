import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Subscription from '../../../../../database/models/subscription.model';
import Organization from '../../../../../database/models/organization.model';
import Product from '../../../../../database/models/product.model';
import { UpdateSubscriptionDto } from '../dto/update-subscription.dto';

@Injectable()
export class UpdateSubscriptionUseCase {
  constructor(
    @InjectModel(Subscription)
    private subscriptionModel: typeof Subscription,
  ) {}

  async execute(
    subscriptionId: string,
    dto: UpdateSubscriptionDto,
  ): Promise<Subscription> {
    const subscription = await this.subscriptionModel.findByPk(subscriptionId);

    if (!subscription) {
      throw new NotFoundException('Assinatura não encontrada');
    }

    const updateData: any = {};

    if (dto.status !== undefined) {
      updateData.status = dto.status;
    }

    if (dto.paymentProvider !== undefined) {
      updateData.paymentProvider = dto.paymentProvider;
    }

    if (dto.providerSubscriptionId !== undefined) {
      updateData.providerSubscriptionId = dto.providerSubscriptionId;
    }

    if (dto.trialEndsAt !== undefined) {
      updateData.trialEndsAt = new Date(dto.trialEndsAt);
    }

    if (dto.currentPeriodEnd !== undefined) {
      updateData.currentPeriodEnd = new Date(dto.currentPeriodEnd);
    }

    if (dto.canceledAt !== undefined) {
      updateData.canceledAt = new Date(dto.canceledAt);
    }

    await subscription.update(updateData);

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
