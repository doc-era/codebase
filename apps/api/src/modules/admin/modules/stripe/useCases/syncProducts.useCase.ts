import { Injectable, Inject, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Stripe from 'stripe';
import Product from '../../../../../database/models/product.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = void;

type Response = {
  success: boolean;
  created: number;
  updated: number;
  skipped: number;
  products: Product[];
};

@Injectable()
export class SyncProductsUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(SyncProductsUseCase.name);

  constructor(
    @Inject('STRIPE_CLIENT') private readonly stripeClient: Stripe,
    @InjectModel(Product)
    private productModel: typeof Product,
  ) {}

  async execute(): Promise<Response> {
    let created = 0;
    let updated = 0;
    let skipped = 0;
    const syncedProducts: Product[] = [];

    this.logger.log('Starting product sync from Stripe...');

    // Fetch all active Stripe products with their default prices
    const stripeProducts = await this.stripeClient.products.list({
      active: true,
      expand: ['data.default_price'],
    });

    this.logger.log(
      `Found ${stripeProducts.data.length} active products in Stripe`,
    );

    for (const stripeProduct of stripeProducts.data) {
      const slug = stripeProduct.metadata?.slug;

      if (!slug) {
        this.logger.warn(
          `Stripe product ${stripeProduct.id} has no slug in metadata, skipping`,
        );
        skipped++;
        continue;
      }

      // Get the default price
      const defaultPrice = stripeProduct.default_price as Stripe.Price | null;

      if (!defaultPrice) {
        this.logger.warn(
          `Stripe product ${stripeProduct.id} has no default price, skipping`,
        );
        skipped++;
        continue;
      }

      // Check if product exists locally by slug
      let localProduct = await this.productModel.findOne({
        where: { slug },
      });

      if (localProduct) {
        // Update existing product with Stripe IDs
        localProduct.stripeProductId = stripeProduct.id;
        localProduct.stripePriceId = defaultPrice.id;
        await localProduct.save();

        this.logger.log(`Updated product: ${localProduct.name} (${slug})`);
        updated++;
        syncedProducts.push(localProduct);
      } else {
        // Create new product from Stripe data
        const priceAmount =
          typeof defaultPrice.unit_amount === 'number'
            ? defaultPrice.unit_amount / 100
            : 0;

        localProduct = await this.productModel.create({
          name: stripeProduct.name,
          description: stripeProduct.description || 'Default description',
          slug,
          price: priceAmount,
          currency: defaultPrice.currency.toUpperCase(),
          isAvailable: stripeProduct.active,
          stripeProductId: stripeProduct.id,
          stripePriceId: defaultPrice.id,
        });

        this.logger.log(`Created product: ${localProduct.name} (${slug})`);
        created++;
        syncedProducts.push(localProduct);
      }
    }

    this.logger.log(
      `Product sync completed: ${created} created, ${updated} updated, ${skipped} skipped`,
    );

    return {
      success: true,
      created,
      updated,
      skipped,
      products: syncedProducts,
    };
  }
}
