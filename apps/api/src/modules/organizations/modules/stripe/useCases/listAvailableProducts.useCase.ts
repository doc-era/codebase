import { Injectable, Inject } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Stripe from 'stripe';
import Product from '../../../../../database/models/product.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  organizationId: string;
};

type ProductWithStripeInfo = {
  id: string;
  name: string;
  description: string;
  slug: string;
  price: number;
  currency: string;
  isAvailable: boolean;
  stripeProductId: string | null;
  stripePriceId: string | null;
  storageMeteredPriceId: string | null;
  stripePrice?: {
    id: string;
    amount: number;
    currency: string;
    interval: string;
    intervalCount: number;
  };
  storageMeteredPrice?: {
    id: string;
    tiers: {
      value: number;
      up_to: number;
    }[];
  };
};

type Response = {
  products: ProductWithStripeInfo[];
};

@Injectable()
export class ListAvailableProductsUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @Inject('STRIPE_CLIENT') private readonly stripeClient: Stripe,
    @InjectModel(Product)
    private productModel: typeof Product,
  ) {}

  async execute(_params: Params): Promise<Response> {
    // Get all available products from database
    const products = await this.productModel.findAll({
      where: {
        isAvailable: true,
      },
      order: [['name', 'ASC']],
    });

    // Enrich with Stripe price information
    const productsWithStripeInfo: ProductWithStripeInfo[] = await Promise.all(
      products.map(async (product) => {
        const productData: ProductWithStripeInfo = {
          id: product.id,
          name: product.name,
          description: product.description,
          slug: product.slug,
          price: Number(product.price),
          currency: product.currency,
          isAvailable: product.isAvailable,
          stripeProductId: product.stripeProductId,
          stripePriceId: product.stripePriceId,
          storageMeteredPriceId: product.storageMeteredPriceId,
        };

        // If product has Stripe price ID, fetch detailed price info
        if (product.stripePriceId) {
          try {
            const stripePrice = await this.stripeClient.prices.retrieve(
              product.stripePriceId,
            );

            productData.stripePrice = {
              id: stripePrice.id,
              amount: stripePrice.unit_amount || 0,
              currency: stripePrice.currency,
              interval: stripePrice.recurring?.interval || 'month',
              intervalCount: stripePrice.recurring?.interval_count || 1,
            };
          } catch (error) {
            // If Stripe price fetch fails, just use local data
            console.warn(
              `Failed to fetch Stripe price for product ${product.id}:`,
              error,
            );
          }

          if (product.storageMeteredPriceId) {
            try {
              const stripePrice = await this.stripeClient.prices.retrieve(
                product.storageMeteredPriceId,
                {
                  expand: ['tiers'],
                },
              );

              productData.storageMeteredPrice = {
                id: stripePrice.id,
                tiers: stripePrice.tiers?.map((tier) => ({
                  value: tier.unit_amount || 0,
                  up_to: tier.up_to || 0,
                })),
              };
            } catch (error) {
              console.warn(
                `Failed to fetch Stripe price for product ${product.id}:`,
                error,
              );
            }
          }
        }

        return productData;
      }),
    );

    return {
      products: productsWithStripeInfo,
    };
  }
}
