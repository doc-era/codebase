import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import {
  activeProductIds,
  buildStripeSubscription,
  createBillingProduct,
  createOrgWithSubscription,
  reloadSubscription,
  stripeError,
  stripeLinkedSubscription,
} from '../../../../../../tests/helpers/billing';
import { SyncStripeSubscriptionUseCase } from '../../../../organizations/modules/stripe/useCases/syncStripeSubscription.useCase';
import { createSubscriptionProduct } from '../../../../../../tests/factories/subscriptionProduct.factory';
import Product from '../../../../../database/models/product.model';
import { SubscriptionStatus } from '../../../../../database/enums/SubscriptionStatus';
import { CheckSubscriptionAccessUseCase } from '../../../../organizations/modules/subscriptions/useCases/check-subscription-access.useCase';
import { ListProductsUseCase as OrgListProductsUseCase } from '../../../../organizations/modules/products/useCases/list-products.useCase';
import { DeleteProductUseCase } from '../../products/useCases/delete-product.useCase';
import { UpdateProductUseCase } from '../../products/useCases/update-product.useCase';
import { CancelSubscriptionUseCase } from './cancel-subscription.useCase';
import { UpdateSubscriptionUseCase } from './update-subscription.useCase';

/** Admin billing actions, checked through what organizations can then use. */
describe('Admin billing actions', () => {
  let module: TestingModule;
  const stripe = {
    subscriptions: { cancel: jest.fn(), retrieve: jest.fn() },
  };

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        SyncStripeSubscriptionUseCase,
        CancelSubscriptionUseCase,
        UpdateSubscriptionUseCase,
        DeleteProductUseCase,
        UpdateProductUseCase,
        OrgListProductsUseCase,
        CheckSubscriptionAccessUseCase,
      ],
    })
      .overrideProvider('STRIPE_CLIENT')
      .useValue(stripe)
      .compile();
  });

  afterAll(() => module.close());

  beforeEach(() => jest.resetAllMocks());

  const hasAccess = async (organizationId: string) =>
    (
      await module
        .get(CheckSubscriptionAccessUseCase)
        .execute({ organizationId })
    ).hasAccess;

  it('cancel removes access for that organization only (no Stripe subscription: local only)', async () => {
    const target = await createOrgWithSubscription({
      subscription: { status: SubscriptionStatus.TRIAL },
    });
    const other = await createOrgWithSubscription();

    await module.get(CancelSubscriptionUseCase).execute(target.subscription.id);

    const row = await reloadSubscription(target.subscription.id);
    expect(row!.status).toBe(SubscriptionStatus.CANCELED);
    expect(row!.canceledAt).toBeInstanceOf(Date);
    expect(await hasAccess(target.organization.id)).toBe(false);
    expect(await hasAccess(other.organization.id)).toBe(true);
    expect(stripe.subscriptions.cancel).not.toHaveBeenCalled();
  });

  describe('cancel of a Stripe subscription', () => {
    const canceledAt = 1_768_000_000;

    const stripeOrg = () =>
      createOrgWithSubscription({
        subscription: stripeLinkedSubscription({
          status: SubscriptionStatus.ACTIVE,
        }),
      });

    /** Stripe's state for the subscription, as retrieve and cancel see it. */
    const stripeState = (id: string, status: 'active' | 'canceled') =>
      buildStripeSubscription({
        id,
        status,
        items: [{ priceId: 'price_plan' }],
        canceled_at: status === 'canceled' ? canceledAt : null,
      });

    it('cancels in Stripe immediately (no proration, no final invoice) and mirrors it locally', async () => {
      const { organization, subscription } = await stripeOrg();
      const stripeId = subscription.providerSubscriptionId!;
      stripe.subscriptions.cancel.mockResolvedValue(
        stripeState(stripeId, 'canceled'),
      );

      await module.get(CancelSubscriptionUseCase).execute(subscription.id);

      expect(stripe.subscriptions.cancel).toHaveBeenCalledTimes(1);
      expect(stripe.subscriptions.cancel).toHaveBeenCalledWith(stripeId, {
        invoice_now: false,
        prorate: false,
      });
      expect(await reloadSubscription(subscription.id)).toMatchObject({
        status: SubscriptionStatus.CANCELED,
        canceledAt: new Date(canceledAt * 1000),
        paymentProvider: subscription.paymentProvider,
        providerSubscriptionId: stripeId,
      });
      expect(await hasAccess(organization.id)).toBe(false);
    });

    it('webhooks arriving after the cancel do not reactivate it', async () => {
      const { subscription } = await stripeOrg();
      const stripeId = subscription.providerSubscriptionId!;
      const canceled = stripeState(stripeId, 'canceled');
      stripe.subscriptions.cancel.mockResolvedValue(canceled);
      await module.get(CancelSubscriptionUseCase).execute(subscription.id);
      const afterCancel = await reloadSubscription(subscription.id);

      // A stale customer.subscription.updated (payload still "active") and
      // then customer.subscription.deleted: sync reads Stripe's current state
      stripe.subscriptions.retrieve.mockResolvedValue(canceled);
      const sync = module.get(SyncStripeSubscriptionUseCase);
      await sync.execute({
        stripeSubscriptionId: stripeId,
        webhookSubscription: stripeState(stripeId, 'active'),
      });
      await sync.execute({ stripeSubscriptionId: stripeId });

      const row = await reloadSubscription(subscription.id);
      expect(row).toMatchObject({
        status: SubscriptionStatus.CANCELED,
        canceledAt: afterCancel!.canceledAt,
        currentPeriodEnd: afterCancel!.currentPeriodEnd,
      });
    });

    it('Stripe failure: error for the admin, local row unchanged', async () => {
      const { organization, subscription } = await stripeOrg();
      const stripeId = subscription.providerSubscriptionId!;
      const before = await reloadSubscription(subscription.id);
      stripe.subscriptions.cancel.mockRejectedValue(
        stripeError('api_connection_error', 'Stripe unreachable'),
      );
      stripe.subscriptions.retrieve.mockResolvedValue(
        stripeState(stripeId, 'active'),
      );

      await expect(
        module.get(CancelSubscriptionUseCase).execute(subscription.id),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(await reloadSubscription(subscription.id)).toEqual(before);
      expect(await hasAccess(organization.id)).toBe(true);
    });

    it('already canceled in Stripe (e.g. from the dashboard): mirrors it', async () => {
      const { subscription } = await stripeOrg();
      const stripeId = subscription.providerSubscriptionId!;
      stripe.subscriptions.cancel.mockRejectedValue(
        stripeError(
          'invalid_request_error',
          'This subscription is already canceled',
        ),
      );
      stripe.subscriptions.retrieve.mockResolvedValue(
        stripeState(stripeId, 'canceled'),
      );

      await module.get(CancelSubscriptionUseCase).execute(subscription.id);

      expect(await reloadSubscription(subscription.id)).toMatchObject({
        status: SubscriptionStatus.CANCELED,
        canceledAt: new Date(canceledAt * 1000),
      });
    });
  });

  it('update can extend a trial and restore access', async () => {
    const { organization, subscription } = await createOrgWithSubscription({
      subscription: { status: SubscriptionStatus.CANCELED },
    });
    const trialEndsAt = new Date(Date.now() + 7 * 24 * 3600 * 1000);

    await module.get(UpdateSubscriptionUseCase).execute(subscription.id, {
      status: SubscriptionStatus.TRIAL,
      trialEndsAt: trialEndsAt.toISOString(),
    });

    expect(await reloadSubscription(subscription.id)).toMatchObject({
      status: SubscriptionStatus.TRIAL,
      trialEndsAt,
    });
    expect(await hasAccess(organization.id)).toBe(true);
  });

  it('404s for unknown subscriptions', async () => {
    await expect(
      module
        .get(CancelSubscriptionUseCase)
        .execute('00000000-0000-4000-8000-000000000000'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  describe('products', () => {
    it('a hidden product is no longer offered, but subscribers keep it', async () => {
      const key = randomUUID().slice(0, 8);
      const product = await createBillingProduct({
        name: `Oferta ${key}`,
        slug: `offer-${key}`,
      });
      const { subscription } = await createOrgWithSubscription({
        products: [product],
      });
      const offered = () =>
        module
          .get(OrgListProductsUseCase)
          .execute({ organizationId: randomUUID(), search: key })
          .then((r) => r.products.map((p) => p.id));

      expect(await offered()).toEqual([product.id]);

      await module
        .get(UpdateProductUseCase)
        .execute({ productId: product.id, isAvailable: false });

      expect(await offered()).toEqual([]);
      expect(await activeProductIds(subscription.id)).toEqual([product.id]);
    });

    it('deletes an unused product', async () => {
      const product = await createBillingProduct();

      await module.get(DeleteProductUseCase).execute({ productId: product.id });

      expect(await Product.findByPk(product.id)).toBeNull();
    });

    it('never deletes a product organizations are subscribed to (it would silently drop their access)', async () => {
      const product = await createBillingProduct();
      const { subscription } = await createOrgWithSubscription({
        products: [product],
      });

      await expect(
        module.get(DeleteProductUseCase).execute({ productId: product.id }),
      ).rejects.toBeInstanceOf(ConflictException); // 409, not a 500

      expect(await Product.findByPk(product.id)).not.toBeNull();
      expect(await activeProductIds(subscription.id)).toEqual([product.id]);
    });

    it('a product only in past subscriptions is still refused with 409 (history points to it)', async () => {
      const product = await createBillingProduct();
      const { subscription } = await createOrgWithSubscription();
      await createSubscriptionProduct({
        subscriptionId: subscription.id,
        productId: product.id,
        data: { removedAt: new Date() },
      });

      await expect(
        module.get(DeleteProductUseCase).execute({ productId: product.id }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(await Product.findByPk(product.id)).not.toBeNull();
    });
  });
});
