import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Subscription from '../../../../../database/models/subscription.model';
import Product from '../../../../../database/models/product.model';
import SubscriptionProduct from '../../../../../database/models/subscription-product.model';
import { AddProductDto } from '../dto/add-product.dto';
import { UpdateStripeSubscriptionUseCase } from '../../stripe/useCases/updateStripeSubscription.useCase';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';

type Params = {
  organizationId: string;
  dto: AddProductDto;
};

type Response = Subscription;

@Injectable()
export class AddProductToSubscriptionUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(AddProductToSubscriptionUseCase.name);

  constructor(
    @InjectModel(Subscription)
    private subscriptionModel: typeof Subscription,
    @InjectModel(Product)
    private productModel: typeof Product,
    @InjectModel(SubscriptionProduct)
    private subscriptionProductModel: typeof SubscriptionProduct,
    private updateStripeSubscriptionUseCase: UpdateStripeSubscriptionUseCase,
    private sequelize: Sequelize,
  ) {}

  async execute(
    { organizationId, dto }: Params,
    transaction?: Transaction,
  ): Promise<Subscription> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute({ organizationId, dto }, transaction);
      });
    }
    // Find subscription
    const subscription = await this.subscriptionModel.findOne({
      where: { organizationId },
      transaction,
    });

    if (!subscription) {
      throw new NotFoundException('Assinatura não encontrada');
    }

    // Verify product exists and is available
    const product = await this.productModel.findByPk(dto.productId, {
      transaction,
    });
    if (!product) {
      throw new NotFoundException('Produto não encontrado');
    }

    if (!product.isAvailable) {
      throw new BadRequestException('Produto não está disponível');
    }

    // Check if product is already in subscription
    const existingSubscriptionProduct =
      await this.subscriptionProductModel.findOne({
        where: {
          subscriptionId: subscription.id,
          productId: dto.productId,
          removedAt: null,
        },
        transaction,
      });

    if (existingSubscriptionProduct) {
      throw new BadRequestException('Produto já está na assinatura');
    }

    // Add product to subscription in database
    await this.subscriptionProductModel.create(
      {
        subscriptionId: subscription.id,
        productId: dto.productId,
        quantity: dto.quantity || 1,
        addedAt: new Date(),
        removedAt: null,
      },
      { transaction },
    );

    // If subscription is using Stripe, update it there too
    if (
      subscription.paymentProvider === PaymentProvider.STRIPE &&
      subscription.providerSubscriptionId
    ) {
      this.logger.log(
        `Updating Stripe subscription ${subscription.providerSubscriptionId} with new product ${dto.productId}`,
      );

      try {
        await this.updateStripeSubscriptionUseCase.execute({
          organizationId,
          productIdsToAdd: [dto.productId],
          productIdsToRemove: [],
        });

        this.logger.log(
          `Successfully updated Stripe subscription ${subscription.providerSubscriptionId}`,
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
        transaction,
      },
    );

    return updatedSubscription!;
  }
}
