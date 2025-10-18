import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Subscription from '../../../../../database/models/subscription.model';
import Product from '../../../../../database/models/product.model';
import SubscriptionProduct from '../../../../../database/models/subscription-product.model';
import { AddProductDto } from '../dto/add-product.dto';

@Injectable()
export class AddProductToSubscriptionUseCase {
  constructor(
    @InjectModel(Subscription)
    private subscriptionModel: typeof Subscription,
    @InjectModel(Product)
    private productModel: typeof Product,
    @InjectModel(SubscriptionProduct)
    private subscriptionProductModel: typeof SubscriptionProduct,
  ) {}

  async execute(
    organizationId: string,
    dto: AddProductDto,
  ): Promise<Subscription> {
    // Find subscription
    const subscription = await this.subscriptionModel.findOne({
      where: { organizationId },
    });

    if (!subscription) {
      throw new NotFoundException('Assinatura não encontrada');
    }

    // Verify product exists and is available
    const product = await this.productModel.findByPk(dto.productId);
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
      });

    if (existingSubscriptionProduct) {
      throw new BadRequestException('Produto já está na assinatura');
    }

    // Add product to subscription
    await this.subscriptionProductModel.create({
      subscriptionId: subscription.id,
      productId: dto.productId,
      quantity: dto.quantity || 1,
      addedAt: new Date(),
      removedAt: null,
    });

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
