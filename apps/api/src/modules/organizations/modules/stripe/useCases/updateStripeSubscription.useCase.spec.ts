import { TestingModule } from '@nestjs/testing';
import Stripe from 'stripe';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import {
  activeProductIds,
  buildStripeSubscription,
  createBillingProduct,
  createOrgWithSubscription,
  stripeError,
  stripeLinkedSubscription,
  uniqueId,
} from '../../../../../../tests/helpers/billing';
import SubscriptionProduct from '../../../../../database/models/subscription-product.model';
import Product from '../../../../../database/models/product.model';
import { UpdateStripeSubscriptionUseCase } from './updateStripeSubscription.useCase';

/**
 * Stripe is mocked at the SDK boundary with a tiny in-memory subscription so
 * retries see what earlier calls did (as the real API would).
 */
class FakeStripeSubscription {
  items: { id: string; priceId: string; metered: boolean }[] = [];

  constructor(
    readonly id: string,
    private readonly meteredPrices: Set<string>,
  ) {}

  add(priceId: string) {
    const item = {
      id: uniqueId('si'),
      priceId,
      metered: this.meteredPrices.has(priceId),
    };
    this.items.push(item);
    return item;
  }

  prices() {
    return this.items.map((item) => item.priceId).sort();
  }

  snapshot(): Stripe.Subscription {
    const sub = buildStripeSubscription({
      id: this.id,
      items: this.items.map((item) => ({
        priceId: item.priceId,
        metered: item.metered,
      })),
    });
    // keep the item ids stable between snapshots
    sub.items.data.forEach((data, index) => {
      (data as { id: string }).id = this.items[index].id;
    });
    return sub;
  }
}

describe('UpdateStripeSubscriptionUseCase', () => {
  let module: TestingModule;
  let useCase: UpdateStripeSubscriptionUseCase;
  let fake: FakeStripeSubscription;
  const meteredPrices = new Set<string>();

  const stripe = {
    subscriptions: { retrieve: jest.fn() },
    subscriptionItems: { create: jest.fn(), del: jest.fn() },
  };

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [UpdateStripeSubscriptionUseCase],
    })
      .overrideProvider('STRIPE_CLIENT')
      .useValue(stripe)
      .compile();

    useCase = module.get(UpdateStripeSubscriptionUseCase);
  });

  afterAll(() => module.close());

  beforeEach(() => {
    jest.resetAllMocks();
    stripe.subscriptions.retrieve.mockImplementation(async (id: string) => {
      if (id !== fake.id) throw stripeError('invalid_request_error', 'nope');
      return fake.snapshot();
    });
    stripe.subscriptionItems.create.mockImplementation(
      async ({ price }: { price: string }) => fake.add(price),
    );
    stripe.subscriptionItems.del.mockImplementation(async (itemId: string) => {
      fake.items = fake.items.filter((item) => item.id !== itemId);
      return { id: itemId, deleted: true };
    });
  });

  const meteredProduct = async (meteredPriceId = uniqueId('price_meter')) => {
    meteredPrices.add(meteredPriceId);
    return createBillingProduct({ storageMeteredPriceId: meteredPriceId });
  };

  /** Org on Stripe whose Stripe subscription matches its local products. */
  const stripeOrg = async (products: Product[]) => {
    const { organization, subscription } = await createOrgWithSubscription({
      subscription: stripeLinkedSubscription(),
      products,
    });
    fake = new FakeStripeSubscription(
      subscription.providerSubscriptionId!,
      meteredPrices,
    );
    const metered = new Set<string>();
    for (const product of products) {
      fake.add(product.stripePriceId!);
      if (product.storageMeteredPriceId)
        metered.add(product.storageMeteredPriceId);
    }
    metered.forEach((price) => fake.add(price));
    return { organization, subscription };
  };

  describe('products no longer offered (isAvailable false)', () => {
    it('cannot be added: refused before anything changes in Stripe', async () => {
      const base = await createBillingProduct();
      const other = await createBillingProduct();
      const hidden = await createBillingProduct({ isAvailable: false });
      const { organization, subscription } = await stripeOrg([base, other]);
      const pricesBefore = fake.prices();

      await expect(
        useCase.execute({
          organizationId: organization.id,
          productIdsToRemove: [other.id],
          productIdsToAdd: [hidden.id],
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.stripe.productUnavailable',
      });

      expect(stripe.subscriptionItems.create).not.toHaveBeenCalled();
      expect(stripe.subscriptionItems.del).not.toHaveBeenCalled();
      expect(fake.prices()).toEqual(pricesBefore);
      expect(await activeProductIds(subscription.id)).toEqual(
        [base.id, other.id].sort(),
      );
    });

    it('an organization that already has one keeps it (re-sending it is fine)', async () => {
      const hidden = await createBillingProduct({ isAvailable: false });
      const { organization, subscription } = await stripeOrg([hidden]);

      await useCase.execute({
        organizationId: organization.id,
        productIdsToAdd: [hidden.id],
      });

      expect(stripe.subscriptionItems.create).not.toHaveBeenCalled();
      expect(await activeProductIds(subscription.id)).toEqual([hidden.id]);
    });
  });

  it('adds a product: Stripe item + local link, and its metered price once', async () => {
    const base = await createBillingProduct();
    const docs = await meteredProduct();
    const { organization, subscription } = await stripeOrg([base]);

    const result = await useCase.execute({
      organizationId: organization.id,
      productIdsToAdd: [docs.id, docs.id],
    });

    expect(fake.prices()).toEqual(
      [
        base.stripePriceId!,
        docs.stripePriceId!,
        docs.storageMeteredPriceId!,
      ].sort(),
    );
    expect(await activeProductIds(subscription.id)).toEqual(
      [base.id, docs.id].sort(),
    );
    expect(result.subscription.products.map((p) => p.id).sort()).toEqual(
      [base.id, docs.id].sort(),
    );
  });

  it('is safe to run twice (retry after a timeout): no duplicate item or link', async () => {
    const base = await createBillingProduct();
    const extra = await meteredProduct();
    const { organization, subscription } = await stripeOrg([base]);
    const params = {
      organizationId: organization.id,
      productIdsToAdd: [extra.id],
    };

    await useCase.execute(params);
    await useCase.execute(params);

    expect(stripe.subscriptionItems.create).toHaveBeenCalledTimes(2); // flat + metered
    expect(fake.items).toHaveLength(3);
    expect(
      await SubscriptionProduct.count({
        where: { subscriptionId: subscription.id, productId: extra.id },
      }),
    ).toBe(1);
  });

  it('removes a product and the metered price nobody else needs', async () => {
    const base = await createBillingProduct();
    const docs = await meteredProduct();
    const { organization, subscription } = await stripeOrg([base, docs]);

    await useCase.execute({
      organizationId: organization.id,
      productIdsToRemove: [docs.id],
    });

    expect(fake.prices()).toEqual([base.stripePriceId!]);
    expect(await activeProductIds(subscription.id)).toEqual([base.id]);
    // soft delete: history is kept
    const link = await SubscriptionProduct.findOne({
      where: { subscriptionId: subscription.id, productId: docs.id },
    });
    expect(link!.removedAt).toBeInstanceOf(Date);
  });

  it('keeps a shared metered price while another product still needs it', async () => {
    const shared = uniqueId('price_meter');
    const docs = await meteredProduct(shared);
    const ocr = await meteredProduct(shared);
    const { organization } = await stripeOrg([docs, ocr]);

    await useCase.execute({
      organizationId: organization.id,
      productIdsToRemove: [ocr.id],
    });

    expect(fake.prices()).toEqual([docs.stripePriceId!, shared].sort());
  });

  it('swaps products in one call', async () => {
    const oldPlan = await createBillingProduct();
    const newPlan = await createBillingProduct();
    const { organization, subscription } = await stripeOrg([oldPlan]);

    await useCase.execute({
      organizationId: organization.id,
      productIdsToAdd: [newPlan.id],
      productIdsToRemove: [oldPlan.id],
    });

    expect(fake.prices()).toEqual([newPlan.stripePriceId!]);
    expect(await activeProductIds(subscription.id)).toEqual([newPlan.id]);
  });

  it('Stripe failure mid-way rolls back local changes, and a retry heals the partial Stripe state', async () => {
    const oldPlan = await createBillingProduct();
    const newPlan = await createBillingProduct();
    const { organization, subscription } = await stripeOrg([oldPlan]);
    stripe.subscriptionItems.create.mockRejectedValueOnce(
      stripeError('card_error', 'Your card was declined.', 'card_declined'),
    );
    const params = {
      organizationId: organization.id,
      productIdsToAdd: [newPlan.id],
      productIdsToRemove: [oldPlan.id],
    };

    await expect(useCase.execute(params)).rejects.toThrow('declined');

    // Stripe already dropped the old item, but the DB was rolled back
    expect(fake.prices()).toEqual([]);
    expect(await activeProductIds(subscription.id)).toEqual([oldPlan.id]);

    await useCase.execute(params);

    expect(fake.prices()).toEqual([newPlan.stripePriceId!]);
    expect(await activeProductIds(subscription.id)).toEqual([newPlan.id]);
  });

  it('unknown subscription in Stripe (resource_missing) changes nothing locally', async () => {
    const base = await createBillingProduct();
    const extra = await createBillingProduct();
    const { organization, subscription } = await stripeOrg([base]);
    stripe.subscriptions.retrieve.mockRejectedValueOnce(
      stripeError(
        'invalid_request_error',
        'No such subscription',
        'resource_missing',
      ),
    );

    await expect(
      useCase.execute({
        organizationId: organization.id,
        productIdsToAdd: [extra.id],
      }),
    ).rejects.toThrow('No such subscription');
    expect(await activeProductIds(subscription.id)).toEqual([base.id]);
  });

  it('rejects products that do not exist or are not synced, before touching Stripe', async () => {
    const base = await createBillingProduct();
    const unsynced = await createBillingProduct({ stripePriceId: null });
    const { organization, subscription } = await stripeOrg([base]);

    await expect(
      useCase.execute({
        organizationId: organization.id,
        productIdsToAdd: [unsynced.id],
      }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.stripe.productNotSynced',
    });
    await expect(
      useCase.execute({
        organizationId: organization.id,
        productIdsToAdd: ['00000000-0000-4000-8000-000000000000'],
      }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.stripe.productNotFound',
    });

    expect(stripe.subscriptionItems.create).not.toHaveBeenCalled();
    expect(await activeProductIds(subscription.id)).toEqual([base.id]);
  });

  it('refuses subscriptions that are not on Stripe', async () => {
    const product = await createBillingProduct();
    const { organization } = await createOrgWithSubscription({
      products: [product],
    });

    await expect(
      useCase.execute({
        organizationId: organization.id,
        productIdsToAdd: [product.id],
      }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.stripe.mustBeActiveToModify',
    });
    expect(stripe.subscriptions.retrieve).not.toHaveBeenCalled();
  });

  it("only changes the caller's subscription", async () => {
    const product = await createBillingProduct();
    const extra = await createBillingProduct();
    const other = await createOrgWithSubscription({
      subscription: stripeLinkedSubscription(),
      products: [product],
    });
    const { organization } = await stripeOrg([product]);

    await useCase.execute({
      organizationId: organization.id,
      productIdsToAdd: [extra.id],
      productIdsToRemove: [product.id],
    });

    expect(stripe.subscriptions.retrieve).not.toHaveBeenCalledWith(
      other.subscription.providerSubscriptionId,
      expect.anything(),
    );
    expect(await activeProductIds(other.subscription.id)).toEqual([product.id]);
  });
});
