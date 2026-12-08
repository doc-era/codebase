import { NotFoundException } from '@nestjs/common';
import { TestingModule } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import {
  activeProductIds,
  createBillingProduct,
  createOrgWithSubscription,
  reloadSubscription,
} from '../../../../../../tests/helpers/billing';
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

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        CancelSubscriptionUseCase,
        UpdateSubscriptionUseCase,
        DeleteProductUseCase,
        UpdateProductUseCase,
        OrgListProductsUseCase,
        CheckSubscriptionAccessUseCase,
      ],
    }).compile();
  });

  afterAll(() => module.close());

  const hasAccess = async (organizationId: string) =>
    (
      await module
        .get(CheckSubscriptionAccessUseCase)
        .execute({ organizationId })
    ).hasAccess;

  it('cancel removes access for that organization only', async () => {
    const target = await createOrgWithSubscription();
    const other = await createOrgWithSubscription();

    await module.get(CancelSubscriptionUseCase).execute(target.subscription.id);

    const row = await reloadSubscription(target.subscription.id);
    expect(row!.status).toBe(SubscriptionStatus.CANCELED);
    expect(row!.canceledAt).toBeInstanceOf(Date);
    expect(await hasAccess(target.organization.id)).toBe(false);
    expect(await hasAccess(other.organization.id)).toBe(true);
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
      ).rejects.toThrow();

      expect(await Product.findByPk(product.id)).not.toBeNull();
      expect(await activeProductIds(subscription.id)).toEqual([product.id]);
    });
  });
});
