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

    // Fetch every Stripe product (all pages, archived ones too so they are
    // hidden locally) with its default price
    const stripeProducts: Stripe.Product[] = [];
    for await (const stripeProduct of this.stripeClient.products.list({
      limit: 100,
      expand: ['data.default_price'],
    })) {
      stripeProducts.push(stripeProduct);
    }

    this.logger.debug(`Found ${stripeProducts.length} products in Stripe`);

    for (const stripeProduct of stripeProducts) {
      const slug = stripeProduct.metadata?.slug;

      if (!slug) {
        this.logger.warn(
          `Stripe product ${stripeProduct.id} has no slug in metadata, skipping`,
        );
        skipped++;
        continue;
      }

      if (!stripeProduct.active) {
        // Archived in Stripe: stop offering it, never create it locally
        const archived = await this.productModel.findOne({ where: { slug } });
        if (archived?.isAvailable) {
          archived.isAvailable = false;
          await archived.save();
          this.logger.log(`Archived product: ${archived.name} (${slug})`);
          updated++;
          syncedProducts.push(archived);
        } else {
          skipped++;
        }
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

      // Fetch all prices for this product to find storage metered price
      const allPrices = await this.stripeClient.prices.list({
        product: stripeProduct.id,
        active: true,
        limit: 100,
      });

      // Find storage metered price (usage-based with meter)
      let storageMeteredPriceId: string | null = null;
      for (const price of allPrices.data) {
        // Check if this is a metered price for storage
        // recurring.usage_type will be 'metered' and recurring.meter will be a meter ID
        if (price.billing_scheme === 'tiered') {
          // This is a metered price, likely our storage price
          storageMeteredPriceId = price.id;
          this.logger.debug(
            `Found storage metered price ${price.id} for product ${stripeProduct.id} with meter ${price.recurring.meter}`,
          );
          break;
        }
      }

      // Check if product exists locally by slug
      let localProduct = await this.productModel.findOne({
        where: { slug },
      });

      if (localProduct) {
        // Detect and update changes from Stripe
        const changedFields: string[] = [];
        const priceAmount =
          typeof defaultPrice.unit_amount === 'number'
            ? defaultPrice.unit_amount / 100
            : 0;
        const stripeCurrency = defaultPrice.currency.toUpperCase();

        // Check each field for changes
        if (localProduct.stripeProductId !== stripeProduct.id) {
          localProduct.stripeProductId = stripeProduct.id;
          changedFields.push('stripeProductId');
        }

        if (localProduct.stripePriceId !== defaultPrice.id) {
          localProduct.stripePriceId = defaultPrice.id;
          changedFields.push('stripePriceId');
        }

        if (localProduct.storageMeteredPriceId !== storageMeteredPriceId) {
          localProduct.storageMeteredPriceId = storageMeteredPriceId;
          changedFields.push('storageMeteredPriceId');
        }

        if (localProduct.name !== stripeProduct.name) {
          localProduct.name = stripeProduct.name;
          changedFields.push('name');
        }

        // Without a description in Stripe, keep the local one
        if (
          stripeProduct.description &&
          localProduct.description !== stripeProduct.description
        ) {
          localProduct.description = stripeProduct.description;
          changedFields.push('description');
        }

        // DECIMAL columns come back from Postgres as strings ("50.00")
        if (Number(localProduct.price) !== priceAmount) {
          localProduct.price = priceAmount;
          changedFields.push('price');
        }

        if (localProduct.currency !== stripeCurrency) {
          localProduct.currency = stripeCurrency;
          changedFields.push('currency');
        }

        if (localProduct.isAvailable !== stripeProduct.active) {
          localProduct.isAvailable = stripeProduct.active;
          changedFields.push('isAvailable');
        }

        if (changedFields.length > 0) {
          await localProduct.save();
          this.logger.log(
            `Updated product: ${localProduct.name} (${slug}) - Changed fields: ${changedFields.join(', ')}`,
          );
          updated++;
        } else {
          this.logger.log(
            `No changes for product: ${localProduct.name} (${slug})`,
          );
          skipped++;
        }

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
          storageMeteredPriceId: storageMeteredPriceId,
        });

        this.logger.debug(
          `Created product: ${localProduct.name} (${slug}) with storage price: ${storageMeteredPriceId || 'none'}`,
        );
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
