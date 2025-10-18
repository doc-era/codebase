import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import Subscription from '../../../../../database/models/subscription.model';
import Product from '../../../../../database/models/product.model';
import SubscriptionProduct from '../../../../../database/models/subscription-product.model';
import Organization from '../../../../../database/models/organization.model';
import { SubscriptionStatus } from '../../../../../database/enums/SubscriptionStatus';

@Injectable()
export class CreateSubscriptionUseCase {
  constructor(
    @InjectModel(Subscription)
    private subscriptionModel: typeof Subscription,
    @InjectModel(Product)
    private productModel: typeof Product,
    @InjectModel(SubscriptionProduct)
    private subscriptionProductModel: typeof SubscriptionProduct,
    @InjectModel(Organization)
    private organizationModel: typeof Organization,
  ) {}

  async execute(
    organizationId: string,
    transaction?: Transaction,
  ): Promise<Subscription> {
    // Verify organization exists
    const organization = await this.organizationModel.findByPk(organizationId, {
      transaction,
    });
    if (!organization) {
      throw new NotFoundException('Organização não encontrada');
    }

    // Get default product "Gestão de documentos"
    const defaultProduct = await this.productModel.findOne({
      where: { slug: 'gestao-de-documentos' },
      transaction,
    });

    if (!defaultProduct) {
      throw new NotFoundException(
        'Produto padrão "Gestão de documentos" não encontrado',
      );
    }

    // Calculate trial period (30 days)
    const trialStartsAt = new Date();
    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + 30);

    // Create subscription
    const subscription = await this.subscriptionModel.create(
      {
        organizationId,
        status: SubscriptionStatus.TRIAL,
        paymentProvider: null,
        providerSubscriptionId: null,
        trialStartsAt,
        trialEndsAt,
        currentPeriodStart: null,
        currentPeriodEnd: null,
        canceledAt: null,
      },
      { transaction },
    );

    // Add default product to subscription
    await this.subscriptionProductModel.create(
      {
        subscriptionId: subscription.id,
        productId: defaultProduct.id,
        quantity: 1,
        addedAt: new Date(),
        removedAt: null,
      },
      { transaction },
    );

    // Reload subscription with products
    const subscriptionWithProducts = await this.subscriptionModel.findByPk(
      subscription.id,
      {
        include: [
          {
            model: Product,
            through: {
              where: { removedAt: null },
            },
          },
        ],
        transaction,
      },
    );

    return subscriptionWithProducts!;
  }
}
