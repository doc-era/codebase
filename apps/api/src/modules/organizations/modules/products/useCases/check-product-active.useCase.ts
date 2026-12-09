import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Subscription from '../../../../../database/models/subscription.model';
import Product from '../../../../../database/models/product.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { SubscriptionStatus } from '../../../../../database/enums/SubscriptionStatus';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';

type Params = {
  organizationId: string;
  productSlug: 'document-intelligence' | 'customer-management';
};

type Response = boolean;

@Injectable()
export class CheckProductActiveUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(CheckProductActiveUseCase.name);

  constructor(
    @InjectModel(Subscription)
    private readonly subscriptionModel: typeof Subscription,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { organizationId, productSlug } = params;

    try {
      // Find subscription with products
      const subscription = await this.subscriptionModel.findOne({
        where: { organizationId },
        include: [
          {
            model: Product,
            where: { slug: productSlug },
            through: {
              where: { removedAt: null },
              attributes: [],
            },
            required: false, // LEFT JOIN
          },
        ],
        transaction,
      });

      if (!subscription) {
        this.logger.debug(
          `No subscription found for organization ${organizationId}`,
        );
        return false;
      }

      // Check if subscription has access (trial or active)
      const hasSubscriptionAccess =
        subscription.status === SubscriptionStatus.TRIAL ||
        subscription.status === SubscriptionStatus.ACTIVE;

      if (!hasSubscriptionAccess) {
        this.logger.debug(
          `Subscription for organization ${organizationId} is not active (status: ${subscription.status})`,
        );
        return false;
      }

      // Check if product is in subscription
      const hasProduct =
        subscription.products && subscription.products.length > 0;

      if (!hasProduct) {
        this.logger.debug(
          `Product ${productSlug} not found in subscription for organization ${organizationId}`,
        );
      }

      return hasProduct;
    } catch (error) {
      this.logger.error(
        `Error checking product active: ${error.message}`,
        error.stack,
      );
      return false;
    }
  }
}
