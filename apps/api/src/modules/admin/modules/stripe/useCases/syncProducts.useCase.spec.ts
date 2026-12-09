import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import Stripe from 'stripe';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import {
  createBillingProduct,
  uniqueId,
} from '../../../../../../tests/helpers/billing';
import Product from '../../../../../database/models/product.model';
import { SyncProductsUseCase } from './syncProducts.useCase';

type FakePrice = {
  id: string;
  unit_amount: number | null;
  currency: string;
  billing_scheme: 'per_unit' | 'tiered';
};

type FakeProduct = {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  metadata: Record<string, string>;
  default_price: FakePrice | null;
  prices: FakePrice[];
};

/**
 * The real Stripe SDK (request building, pagination, expand, errors) over a
 * fake transport: requests never leave the process.
 */
class FakeStripeApi {
  products: FakeProduct[] = [];
  requests: string[] = [];

  readonly client = new Stripe('sk_test_fake', {
    httpClient: Stripe.createFetchHttpClient(this.fetch.bind(this)),
    maxNetworkRetries: 0,
  });

  private async fetch(input: string | URL | Request): Promise<Response> {
    const url = new URL(String(input));
    this.requests.push(`${url.pathname}${url.search}`);
    const query = url.searchParams;
    const limit = Number(query.get('limit') ?? 10);

    if (url.pathname === '/v1/products') {
      let items = this.products;
      if (query.get('active') !== null)
        items = items.filter((p) => String(p.active) === query.get('active'));
      const after = query.get('starting_after');
      const start = after ? items.findIndex((p) => p.id === after) + 1 : 0;
      const page = items.slice(start, start + limit);
      return this.json({
        object: 'list',
        url: '/v1/products',
        has_more: start + limit < items.length,
        data: page.map(({ prices: _prices, default_price, ...product }) => ({
          object: 'product',
          ...product,
          default_price: query.get('expand[0]')
            ? default_price && { object: 'price', ...default_price }
            : default_price?.id,
        })),
      });
    }

    if (url.pathname === '/v1/prices') {
      const product = this.products.find((p) => p.id === query.get('product'));
      return this.json({
        object: 'list',
        url: '/v1/prices',
        has_more: false,
        data: (product?.prices ?? []).map((price) => ({
          object: 'price',
          ...price,
          recurring: {
            usage_type:
              price.billing_scheme === 'tiered' ? 'metered' : 'licensed',
            meter: price.billing_scheme === 'tiered' ? 'mtr_1' : null,
          },
        })),
      });
    }

    return this.json(
      { error: { type: 'invalid_request_error', message: 'unexpected' } },
      404,
    );
  }

  private json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  }

  reset() {
    this.products = [];
    this.requests = [];
  }

  addProduct(overrides: Partial<FakeProduct> = {}): FakeProduct {
    const price: FakePrice = {
      id: uniqueId('price'),
      unit_amount: 4990,
      currency: 'brl',
      billing_scheme: 'per_unit',
    };
    const product: FakeProduct = {
      id: uniqueId('prod'),
      name: 'Gestão de documentos',
      description: 'Descrição no Stripe',
      active: true,
      metadata: { slug: `sync-${randomUUID().slice(0, 12)}` },
      default_price: price,
      prices: [price],
      ...overrides,
    };
    this.products.push(product);
    return product;
  }
}

describe('SyncProductsUseCase (admin)', () => {
  let module: TestingModule;
  let useCase: SyncProductsUseCase;
  const api = new FakeStripeApi();

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [SyncProductsUseCase],
    })
      .overrideProvider('STRIPE_CLIENT')
      .useValue(api.client)
      .compile();

    useCase = module.get(SyncProductsUseCase);
  });

  beforeEach(() => api.reset());

  afterAll(() => module.close());

  const local = (slug: string) => Product.findOne({ where: { slug } });

  it('creates local products from Stripe, with flat and metered prices', async () => {
    const meteredPrice: FakePrice = {
      id: uniqueId('price_storage'),
      unit_amount: null,
      currency: 'brl',
      billing_scheme: 'tiered',
    };
    const stripeProduct = api.addProduct();
    stripeProduct.prices.push(meteredPrice);

    const result = await useCase.execute();

    expect(result).toMatchObject({ success: true, created: 1, updated: 0 });
    const product = await local(stripeProduct.metadata.slug);
    expect(product).toMatchObject({
      name: 'Gestão de documentos',
      description: 'Descrição no Stripe',
      currency: 'BRL',
      isAvailable: true,
      stripeProductId: stripeProduct.id,
      stripePriceId: stripeProduct.default_price!.id,
      storageMeteredPriceId: meteredPrice.id,
    });
    expect(Number(product!.price)).toBe(49.9);
  });

  it('is idempotent: a second run changes nothing', async () => {
    const stripeProduct = api.addProduct();
    await useCase.execute();
    const before = (await local(stripeProduct.metadata.slug))!;

    const second = await useCase.execute();

    expect(second).toMatchObject({ created: 0, updated: 0, skipped: 1 });
    const after = (await local(stripeProduct.metadata.slug))!;
    expect(after.updatedAt).toEqual(before.updatedAt);
  });

  it('updates price and ids when they change in Stripe, keeping the local row', async () => {
    const existing = await createBillingProduct({
      slug: `sync-${randomUUID().slice(0, 12)}`,
      price: 30,
      description: 'Descrição local',
    });
    const newPrice: FakePrice = {
      id: uniqueId('price'),
      unit_amount: 5990,
      currency: 'brl',
      billing_scheme: 'per_unit',
    };
    api.addProduct({
      metadata: { slug: existing.slug },
      default_price: newPrice,
      prices: [newPrice],
      description: null,
    });

    const result = await useCase.execute();

    expect(result).toMatchObject({ created: 0, updated: 1 });
    const product = (await local(existing.slug))!;
    expect(product.id).toBe(existing.id);
    expect(Number(product.price)).toBe(59.9);
    expect(product.stripePriceId).toBe(newPrice.id);
    // Stripe has no description: the local one is kept
    expect(product.description).toBe('Descrição local');
  });

  it('hides a product archived in Stripe and never creates archived ones', async () => {
    const existing = await createBillingProduct({
      slug: `sync-${randomUUID().slice(0, 12)}`,
    });
    api.addProduct({ metadata: { slug: existing.slug }, active: false });
    const neverLocal = api.addProduct({ active: false });

    const result = await useCase.execute();

    expect(result).toMatchObject({ created: 0, updated: 1, skipped: 1 });
    expect((await local(existing.slug))!.isAvailable).toBe(false);
    expect(await local(neverLocal.metadata.slug)).toBeNull();
  });

  it('reads every page of products (more than one page in Stripe)', async () => {
    const products = Array.from({ length: 105 }, () => api.addProduct());

    const result = await useCase.execute();

    expect(result.created).toBe(105);
    expect(
      await Product.count({
        where: { slug: products.map((p) => p.metadata.slug) },
      }),
    ).toBe(105);
    expect(
      api.requests.filter((r) => r.startsWith('/v1/products')),
    ).toHaveLength(2);
  });

  it('skips products without slug or default price', async () => {
    api.addProduct({ metadata: {} });
    const noPrice = api.addProduct({ default_price: null });

    const result = await useCase.execute();

    expect(result).toMatchObject({ created: 0, skipped: 2 });
    expect(await local(noPrice.metadata.slug)).toBeNull();
  });
});
