import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import {
  activeProductIds,
  buildStripeSubscription,
  createBillingProduct,
  createOrgWithSubscription,
  stripeError,
  stripeLinkedSubscription,
} from '../../../../../../tests/helpers/billing';
import { UpdateStripeSubscriptionUseCase } from '../../stripe/useCases/updateStripeSubscription.useCase';
import { AddProductToSubscriptionUseCase } from './add-product-to-subscription.useCase';
import { RemoveProductFromSubscriptionUseCase } from './remove-product-from-subscription.useCase';

// Guards against the add flow hanging on its own transaction
jest.setTimeout(20_000);

describe('Subscription products (add / remove)', () => {
  let module: TestingModule;
  let addProduct: AddProductToSubscriptionUseCase;
  let removeProduct: RemoveProductFromSubscriptionUseCase;

  const stripe = {
    subscriptions: { retrieve: jest.fn() },
    subscriptionItems: { create: jest.fn(), del: jest.fn() },
  };

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        AddProductToSubscriptionUseCase,
        RemoveProductFromSubscriptionUseCase,
        UpdateStripeSubscriptionUseCase,
      ],
    })
      .overrideProvider('STRIPE_CLIENT')
      .useValue(stripe)
      .compile();

    addProduct = module.get(AddProductToSubscriptionUseCase);
    removeProduct = module.get(RemoveProductFromSubscriptionUseCase);
  });

  afterAll(() => module.close());

  beforeEach(() => {
    jest.resetAllMocks();
    stripe.subscriptionItems.create.mockResolvedValue({ id: 'si_new' });
    stripe.subscriptionItems.del.mockResolvedValue({ deleted: true });
  });

  describe('without Stripe (trial)', () => {
    it('adds an available product and never calls Stripe', async () => {
      const product = await createBillingProduct();
      const { organization, subscription } = await createOrgWithSubscription();

      const result = await addProduct.execute({
        organizationId: organization.id,
        dto: { productId: product.id },
      });

      expect(result.products.map((p) => p.id)).toEqual([product.id]);
      expect(await activeProductIds(subscription.id)).toEqual([product.id]);
      expect(stripe.subscriptions.retrieve).not.toHaveBeenCalled();
    });

    it('rejects unavailable products, duplicates and unknown ids', async () => {
      const hidden = await createBillingProduct({ isAvailable: false });
      const product = await createBillingProduct();
      const { organization, subscription } = await createOrgWithSubscription({
        products: [product],
      });

      await expect(
        addProduct.execute({
          organizationId: organization.id,
          dto: { productId: hidden.id },
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.subscriptions.productUnavailable',
      });
      await expect(
        addProduct.execute({
          organizationId: organization.id,
          dto: { productId: product.id },
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.subscriptions.productAlreadyAdded',
      });
      await expect(
        addProduct.execute({
          organizationId: organization.id,
          dto: { productId: '00000000-0000-4000-8000-000000000000' },
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.subscriptions.productNotFound',
      });

      expect(await activeProductIds(subscription.id)).toEqual([product.id]);
    });

    it('removes a product by soft-deleting the link (product can be re-added)', async () => {
      const product = await createBillingProduct();
      const { organization, subscription } = await createOrgWithSubscription({
        products: [product],
      });

      const afterRemove = await removeProduct.execute(
        organization.id,
        product.id,
      );
      expect(afterRemove.products).toEqual([]);
      expect(await activeProductIds(subscription.id)).toEqual([]);

      await expect(
        removeProduct.execute(organization.id, product.id),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.subscriptions.productNotInSubscription',
      });

      await addProduct.execute({
        organizationId: organization.id,
        dto: { productId: product.id },
      });
      expect(await activeProductIds(subscription.id)).toEqual([product.id]);
    });
  });

  describe('with a Stripe subscription', () => {
    it('adds the product locally and as a Stripe item, exactly once', async () => {
      const base = await createBillingProduct();
      const extra = await createBillingProduct();
      const { organization, subscription } = await createOrgWithSubscription({
        subscription: stripeLinkedSubscription(),
        products: [base],
      });
      stripe.subscriptions.retrieve.mockResolvedValue(
        buildStripeSubscription({
          id: subscription.providerSubscriptionId!,
          items: [{ priceId: base.stripePriceId! }],
        }),
      );

      const result = await addProduct.execute({
        organizationId: organization.id,
        dto: { productId: extra.id },
      });

      expect(result.products.map((p) => p.id).sort()).toEqual(
        [base.id, extra.id].sort(),
      );
      expect(await activeProductIds(subscription.id)).toEqual(
        [base.id, extra.id].sort(),
      );
      expect(stripe.subscriptionItems.create).toHaveBeenCalledTimes(1);
      expect(stripe.subscriptionItems.create).toHaveBeenCalledWith({
        subscription: subscription.providerSubscriptionId,
        price: extra.stripePriceId,
        quantity: 1,
      });
    });

    it('does not grant the product when Stripe rejects the change', async () => {
      const base = await createBillingProduct();
      const extra = await createBillingProduct();
      const { organization, subscription } = await createOrgWithSubscription({
        subscription: stripeLinkedSubscription(),
        products: [base],
      });
      stripe.subscriptions.retrieve.mockResolvedValue(
        buildStripeSubscription({
          id: subscription.providerSubscriptionId!,
          items: [{ priceId: base.stripePriceId! }],
        }),
      );
      stripe.subscriptionItems.create.mockRejectedValue(
        stripeError('card_error', 'Your card was declined.', 'card_declined'),
      );

      await expect(
        addProduct.execute({
          organizationId: organization.id,
          dto: { productId: extra.id },
        }),
      ).rejects.toThrow('Your card was declined.');

      // No free product: the local link was rolled back with the request
      expect(await activeProductIds(subscription.id)).toEqual([base.id]);
    });

    it('removes the Stripe item together with the local link', async () => {
      const base = await createBillingProduct();
      const extra = await createBillingProduct();
      const { organization, subscription } = await createOrgWithSubscription({
        subscription: stripeLinkedSubscription(),
        products: [base, extra],
      });
      const stripeSub = buildStripeSubscription({
        id: subscription.providerSubscriptionId!,
        items: [
          { priceId: base.stripePriceId! },
          { priceId: extra.stripePriceId! },
        ],
      });
      stripe.subscriptions.retrieve.mockResolvedValue(stripeSub);

      await removeProduct.execute(organization.id, extra.id);

      expect(await activeProductIds(subscription.id)).toEqual([base.id]);
      expect(stripe.subscriptionItems.del).toHaveBeenCalledTimes(1);
      expect(stripe.subscriptionItems.del).toHaveBeenCalledWith(
        stripeSub.items.data[1].id,
      );
    });

    it('keeps the product when Stripe fails to remove it (still billed, so still usable)', async () => {
      const base = await createBillingProduct();
      const extra = await createBillingProduct();
      const { organization, subscription } = await createOrgWithSubscription({
        subscription: stripeLinkedSubscription(),
        products: [base, extra],
      });
      stripe.subscriptions.retrieve.mockResolvedValue(
        buildStripeSubscription({
          id: subscription.providerSubscriptionId!,
          items: [
            { priceId: base.stripePriceId! },
            { priceId: extra.stripePriceId! },
          ],
        }),
      );
      stripe.subscriptionItems.del.mockRejectedValue(
        stripeError('api_connection_error', 'socket hang up'),
      );

      await expect(
        removeProduct.execute(organization.id, extra.id),
      ).rejects.toThrow('socket hang up');

      expect(await activeProductIds(subscription.id)).toEqual(
        [base.id, extra.id].sort(),
      );
    });
  });

  it("never touches another organization's subscription", async () => {
    const product = await createBillingProduct();
    const mine = await createOrgWithSubscription();
    const other = await createOrgWithSubscription({ products: [product] });

    await expect(
      removeProduct.execute(mine.organization.id, product.id),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.subscriptions.productNotInSubscription',
    });
    expect(await activeProductIds(other.subscription.id)).toEqual([product.id]);

    await addProduct.execute({
      organizationId: mine.organization.id,
      dto: { productId: product.id },
    });
    expect(await activeProductIds(mine.subscription.id)).toEqual([product.id]);
    expect(await activeProductIds(other.subscription.id)).toEqual([product.id]);
  });
});
