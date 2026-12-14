import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import {
  buildStripeSubscription,
  createBillingProduct,
  createOrgWithSubscription,
  reloadSubscription,
  stripeError,
  stripeLinkedSubscription,
  uniqueId,
} from '../../../../../../tests/helpers/billing';
import { createUser } from '../../../../../../tests/factories/user.factory';
import { createOrganizationMember } from '../../../../../../tests/factories/organizationMember.factory';
import { createSubscriptionProduct } from '../../../../../../tests/factories/subscriptionProduct.factory';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';
import { SubscriptionStatus } from '../../../../../database/enums/SubscriptionStatus';
import { CreateStripeSubscriptionUseCase } from './createStripeSubscription.useCase';

const CNPJ = '12.345.678/0001-90';
const DAY = 24 * 60 * 60 * 1000;

describe('CreateStripeSubscriptionUseCase', () => {
  let module: TestingModule;
  let useCase: CreateStripeSubscriptionUseCase;

  const stripe = {
    customers: { create: jest.fn(), update: jest.fn() },
    paymentMethods: { attach: jest.fn() },
    subscriptions: { create: jest.fn(), retrieve: jest.fn() },
  };

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [CreateStripeSubscriptionUseCase],
    })
      .overrideProvider('STRIPE_CLIENT')
      .useValue(stripe)
      .compile();

    useCase = module.get(CreateStripeSubscriptionUseCase);
  });

  afterAll(() => module.close());

  beforeEach(() => {
    jest.resetAllMocks();
    stripe.customers.create.mockImplementation(async () => ({
      id: uniqueId('cus'),
    }));
    stripe.customers.update.mockResolvedValue({});
    stripe.paymentMethods.attach.mockResolvedValue({});
  });

  /** Trial org with the given products, owned by a user with an email. */
  const trialOrg = async ({
    trialEndsAt = new Date(Date.now() + 10 * DAY),
    products,
    document = CNPJ,
  }: {
    trialEndsAt?: Date | null;
    products?: Awaited<ReturnType<typeof createBillingProduct>>[];
    document?: string | null;
  } = {}) => {
    const items = products ?? [await createBillingProduct()];
    const result = await createOrgWithSubscription({
      organization: { name: 'Cartório Teste', document },
      subscription: { status: SubscriptionStatus.TRIAL, trialEndsAt },
      products: items,
    });
    const owner = await createUser({});
    await createOrganizationMember({
      data: { organizationId: result.organization.id, userId: owner.id },
    });
    return { ...result, owner, products: items };
  };

  const stripeReturns = (
    status: 'trialing' | 'active' | 'incomplete',
    priceIds: string[],
  ) => {
    const stripeSub = buildStripeSubscription({
      status,
      items: priceIds.map((priceId) => ({ priceId })),
    });
    stripe.subscriptions.create.mockResolvedValue(stripeSub);
    return stripeSub;
  };

  it('creates customer + subscription and links the local row to them (trial carried over)', async () => {
    const docs = await createBillingProduct({
      storageMeteredPriceId: uniqueId('price_storage'),
    });
    const ocr = await createBillingProduct({
      // shares the metered price with `docs`: billed once
      storageMeteredPriceId: docs.storageMeteredPriceId,
    });
    const trialEndsAt = new Date(Date.now() + 10 * DAY);
    const { organization, subscription, owner } = await trialOrg({
      trialEndsAt,
      products: [docs, ocr],
    });
    const stripeSub = stripeReturns('trialing', [
      docs.stripePriceId!,
      ocr.stripePriceId!,
    ]);

    const result = await useCase.execute({
      organizationId: organization.id,
      paymentMethodId: 'pm_card_visa',
    });

    const customerId = (await stripe.customers.create.mock.results[0].value)
      .id as string;
    expect(stripe.customers.create).toHaveBeenCalledWith({
      email: owner.email,
      name: 'Cartório Teste',
      preferred_locales: ['pt-BR'],
      tax_id_data: [{ type: 'br_cnpj', value: CNPJ }],
      metadata: { organizationId: organization.id },
    });
    expect(stripe.paymentMethods.attach).toHaveBeenCalledWith('pm_card_visa', {
      customer: customerId,
    });
    expect(stripe.customers.update).toHaveBeenCalledWith(customerId, {
      invoice_settings: { default_payment_method: 'pm_card_visa' },
      preferred_locales: ['pt-BR'],
    });

    const params = stripe.subscriptions.create.mock.calls[0][0];
    expect(params.customer).toBe(customerId);
    expect(params.trial_end).toBe(Math.floor(trialEndsAt.getTime() / 1000));
    expect(params.metadata).toEqual({
      organizationId: organization.id,
      subscriptionId: subscription.id,
    });
    expect(params.items).toHaveLength(3);
    expect(params.items).toEqual(
      expect.arrayContaining([
        { price: docs.stripePriceId, quantity: 1 },
        { price: ocr.stripePriceId, quantity: 1 },
        { price: docs.storageMeteredPriceId },
      ]),
    );

    const local = await reloadSubscription(subscription.id);
    expect(local).toMatchObject({
      paymentProvider: PaymentProvider.STRIPE,
      providerSubscriptionId: stripeSub.id,
      stripeCustomerId: customerId,
      status: SubscriptionStatus.TRIAL,
    });
    expect(local!.currentPeriodStart).toEqual(
      new Date(stripeSub.items.data[0].current_period_start * 1000),
    );
    expect(local!.currentPeriodEnd).toEqual(
      new Date(stripeSub.items.data[0].current_period_end * 1000),
    );
    expect(result.stripeSubscription).toBe(stripeSub);
  });

  it.each([
    ['pt-BR', 'pt-BR'],
    ['en', 'en'],
  ] as const)(
    'asks Stripe to use the organization language (%s) for hosted invoices and receipts',
    async (defaultLanguage, stripeLocale) => {
      const { organization, products } = await trialOrg();
      await organization.update({ defaultLanguage });
      stripeReturns('trialing', [products[0].stripePriceId!]);

      await useCase.execute({
        organizationId: organization.id,
        paymentMethodId: 'pm_card_visa',
      });

      expect(stripe.customers.create).toHaveBeenCalledWith(
        expect.objectContaining({ preferred_locales: [stripeLocale] }),
      );
      expect(stripe.customers.update).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ preferred_locales: [stripeLocale] }),
      );
    },
  );

  it('starts billing right away when the trial is over', async () => {
    const { organization, subscription, products } = await trialOrg({
      trialEndsAt: new Date(Date.now() - DAY),
    });
    stripeReturns('active', [products[0].stripePriceId!]);

    await useCase.execute({
      organizationId: organization.id,
      paymentMethodId: 'pm_card_visa',
    });

    expect(stripe.subscriptions.create.mock.calls[0][0].trial_end).toBe(
      undefined,
    );
    expect((await reloadSubscription(subscription.id))!.status).toBe(
      SubscriptionStatus.ACTIVE,
    );
  });

  it('first payment still pending (incomplete): linked to Stripe, but no access yet', async () => {
    const { organization, subscription, products } = await trialOrg({
      trialEndsAt: new Date(Date.now() - DAY),
    });
    const stripeSub = stripeReturns('incomplete', [products[0].stripePriceId!]);

    await useCase.execute({
      organizationId: organization.id,
      paymentMethodId: 'pm_card_visa',
    });

    expect(await reloadSubscription(subscription.id)).toMatchObject({
      paymentProvider: PaymentProvider.STRIPE,
      providerSubscriptionId: stripeSub.id,
      status: SubscriptionStatus.PAST_DUE,
    });
  });

  it('does not bill products that were removed from the subscription', async () => {
    const kept = await createBillingProduct();
    const removed = await createBillingProduct();
    const { organization, subscription } = await trialOrg({ products: [kept] });
    await createSubscriptionProduct({
      subscriptionId: subscription.id,
      productId: removed.id,
      data: { removedAt: new Date() },
    });
    stripeReturns('trialing', [kept.stripePriceId!]);

    await useCase.execute({
      organizationId: organization.id,
      paymentMethodId: 'pm_card_visa',
    });

    expect(stripe.subscriptions.create.mock.calls[0][0].items).toEqual([
      { price: kept.stripePriceId, quantity: 1 },
    ]);
  });

  it('declined card: nothing is activated and a retry reuses the same Stripe customer', async () => {
    const { organization, subscription, products } = await trialOrg();
    stripe.paymentMethods.attach.mockRejectedValueOnce(
      stripeError('card_error', 'Your card was declined.', 'card_declined'),
    );

    await expect(
      useCase.execute({
        organizationId: organization.id,
        paymentMethodId: 'pm_card_declined',
      }),
    ).rejects.toThrow('Your card was declined.');

    const afterFailure = await reloadSubscription(subscription.id);
    expect(afterFailure).toMatchObject({
      paymentProvider: null,
      providerSubscriptionId: null,
      status: SubscriptionStatus.TRIAL,
    });
    expect(stripe.subscriptions.create).not.toHaveBeenCalled();

    // Retry with another card
    stripeReturns('trialing', [products[0].stripePriceId!]);
    await useCase.execute({
      organizationId: organization.id,
      paymentMethodId: 'pm_card_visa',
    });

    expect(stripe.customers.create).toHaveBeenCalledTimes(1);
    const customerId = afterFailure!.stripeCustomerId;
    expect(customerId).toMatch(/^cus_/);
    expect(stripe.subscriptions.create.mock.calls[0][0].customer).toBe(
      customerId,
    );
    expect((await reloadSubscription(subscription.id))!.stripeCustomerId).toBe(
      customerId,
    );
  });

  it('network error creating the subscription leaves it retryable (not marked as Stripe)', async () => {
    const { organization, subscription, products } = await trialOrg();
    stripe.subscriptions.create.mockRejectedValueOnce(
      stripeError('api_connection_error', 'socket hang up'),
    );

    await expect(
      useCase.execute({
        organizationId: organization.id,
        paymentMethodId: 'pm_card_visa',
      }),
    ).rejects.toThrow('socket hang up');
    expect(await reloadSubscription(subscription.id)).toMatchObject({
      paymentProvider: null,
      providerSubscriptionId: null,
    });

    stripeReturns('trialing', [products[0].stripePriceId!]);
    await expect(
      useCase.execute({
        organizationId: organization.id,
        paymentMethodId: 'pm_card_visa',
      }),
    ).resolves.toBeDefined();
    expect(stripe.customers.create).toHaveBeenCalledTimes(1);
  });

  it('refuses a second activation without calling Stripe', async () => {
    const product = await createBillingProduct();
    const { organization } = await createOrgWithSubscription({
      organization: { document: CNPJ },
      subscription: stripeLinkedSubscription(),
      products: [product],
    });

    await expect(
      useCase.execute({
        organizationId: organization.id,
        paymentMethodId: 'pm_card_visa',
      }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.stripe.alreadyActive',
    });
    expect(stripe.customers.create).not.toHaveBeenCalled();
    expect(stripe.subscriptions.create).not.toHaveBeenCalled();
  });

  it('double click: a concurrent second activation is refused, one Stripe subscription is created', async () => {
    const { organization, subscription, products } = await trialOrg();
    const stripeSub = buildStripeSubscription({
      status: 'trialing',
      items: [{ priceId: products[0].stripePriceId! }],
    });
    let releaseStripe!: () => void;
    const stripeAnswered = new Promise<void>((r) => (releaseStripe = r));
    let reachedStripe!: () => void;
    const stripeReached = new Promise<void>((r) => (reachedStripe = r));
    stripe.subscriptions.create.mockImplementation(async () => {
      reachedStripe();
      await stripeAnswered;
      return stripeSub;
    });
    const activate = () =>
      useCase.execute({
        organizationId: organization.id,
        paymentMethodId: 'pm_card_visa',
      });

    const first = activate();
    await stripeReached; // first request is waiting on Stripe
    await expect(activate()).rejects.toMatchObject({
      status: 409,
      code: 'errors.stripe.activationInProgress',
    });
    releaseStripe();
    await expect(first).resolves.toBeDefined();

    expect(stripe.subscriptions.create).toHaveBeenCalledTimes(1);
    expect(stripe.customers.create).toHaveBeenCalledTimes(1);
    expect(
      (await reloadSubscription(subscription.id))!.providerSubscriptionId,
    ).toBe(stripeSub.id);

    // Once done, another attempt is refused as already active (lock released)
    await expect(activate()).rejects.toMatchObject({
      status: 400,
      code: 'errors.stripe.alreadyActive',
    });
  });

  describe('activating again after the Stripe subscription ended', () => {
    const endedOrg = async () => {
      const product = await createBillingProduct();
      const result = await createOrgWithSubscription({
        organization: { document: CNPJ },
        subscription: stripeLinkedSubscription({
          status: SubscriptionStatus.CANCELED,
          canceledAt: new Date(Date.now() - DAY),
          trialEndsAt: new Date(Date.now() - 40 * DAY),
        }),
        products: [product],
      });
      return { ...result, product };
    };

    it.each(['canceled', 'incomplete_expired'] as const)(
      'Stripe says %s: a new subscription is created for the same customer',
      async (endedStatus) => {
        const { organization, subscription, product } = await endedOrg();
        const previousId = subscription.providerSubscriptionId!;
        stripe.subscriptions.retrieve.mockResolvedValue(
          buildStripeSubscription({ id: previousId, status: endedStatus }),
        );
        const next = stripeReturns('active', [product.stripePriceId!]);

        await useCase.execute({
          organizationId: organization.id,
          paymentMethodId: 'pm_card_visa',
        });

        expect(stripe.subscriptions.retrieve).toHaveBeenCalledWith(previousId);
        expect(stripe.customers.create).not.toHaveBeenCalled();
        expect(stripe.subscriptions.create.mock.calls[0][0]).toMatchObject({
          customer: subscription.stripeCustomerId,
          trial_end: undefined,
        });
        expect(await reloadSubscription(subscription.id)).toMatchObject({
          status: SubscriptionStatus.ACTIVE,
          providerSubscriptionId: next.id,
          stripeCustomerId: subscription.stripeCustomerId,
          canceledAt: null,
        });
      },
    );

    it('canceled locally but still live in Stripe: refused, nothing created', async () => {
      const { organization, subscription } = await endedOrg();
      stripe.subscriptions.retrieve.mockResolvedValue(
        buildStripeSubscription({
          id: subscription.providerSubscriptionId!,
          status: 'active',
        }),
      );

      await expect(
        useCase.execute({
          organizationId: organization.id,
          paymentMethodId: 'pm_card_visa',
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.stripe.previousStillActive',
      });

      expect(stripe.subscriptions.create).not.toHaveBeenCalled();
      expect(stripe.paymentMethods.attach).not.toHaveBeenCalled();
      expect(await reloadSubscription(subscription.id)).toMatchObject({
        status: SubscriptionStatus.CANCELED,
        providerSubscriptionId: subscription.providerSubscriptionId,
      });
    });
  });

  it.each([
    ['no products', { products: [] }, 'errors.stripe.needsProduct'],
    [
      'an invalid document',
      { document: '123' },
      'errors.stripe.documentInvalid',
    ],
    ['no document', { document: null }, 'errors.stripe.documentRequired'],
  ])(
    'rejects an organization with %s before creating anything in Stripe',
    async (_label, overrides, code) => {
      const { organization, subscription } = await trialOrg(overrides);

      await expect(
        useCase.execute({
          organizationId: organization.id,
          paymentMethodId: 'pm_card_visa',
        }),
      ).rejects.toMatchObject({ status: 400, code });

      expect(stripe.customers.create).not.toHaveBeenCalled();
      expect(stripe.subscriptions.create).not.toHaveBeenCalled();
      expect(await reloadSubscription(subscription.id)).toMatchObject({
        paymentProvider: null,
        stripeCustomerId: null,
      });
    },
  );

  it('rejects a product that is not synced with Stripe and creates no subscription', async () => {
    const unsynced = await createBillingProduct({ stripePriceId: null });
    const { organization, subscription } = await trialOrg({
      products: [unsynced],
    });

    await expect(
      useCase.execute({
        organizationId: organization.id,
        paymentMethodId: 'pm_card_visa',
      }),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.stripe.productNotSynced',
    });
    expect(stripe.subscriptions.create).not.toHaveBeenCalled();
    expect((await reloadSubscription(subscription.id))!.paymentProvider).toBe(
      null,
    );
  });

  it("only activates the caller's organization", async () => {
    const mine = await trialOrg();
    const other = await trialOrg();
    stripeReturns('trialing', [mine.products[0].stripePriceId!]);

    await useCase.execute({
      organizationId: mine.organization.id,
      paymentMethodId: 'pm_card_visa',
    });

    expect(await reloadSubscription(other.subscription.id)).toMatchObject({
      paymentProvider: null,
      providerSubscriptionId: null,
      stripeCustomerId: null,
      status: SubscriptionStatus.TRIAL,
    });
  });

  it('404s when the organization has no subscription', async () => {
    await expect(
      useCase.execute({
        organizationId: '00000000-0000-4000-8000-000000000000',
        paymentMethodId: 'pm_card_visa',
      }),
    ).rejects.toMatchObject({
      status: 404,
      code: 'errors.subscriptions.notFound',
    });
  });
});
