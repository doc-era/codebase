import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../../../tests/utils/createTestModule';
import {
  buildStripeSubscription,
  createOrgWithSubscription,
  reloadSubscription,
  stripeError,
  stripeLinkedSubscription,
} from '../../../../../../tests/helpers/billing';
import { SubscriptionStatus } from '../../../../../database/enums/SubscriptionStatus';
import { CancelStripeSubscriptionUseCase } from './cancelStripeSubscription.useCase';
import { RemovePaymentMethodUseCase } from './removePaymentMethod.useCase';
import { SetDefaultPaymentMethodUseCase } from './setDefaultPaymentMethod.useCase';

describe('Stripe cancel and payment methods', () => {
  let module: TestingModule;
  let cancel: CancelStripeSubscriptionUseCase;
  let removePm: RemovePaymentMethodUseCase;
  let setDefaultPm: SetDefaultPaymentMethodUseCase;

  const stripe = {
    subscriptions: { update: jest.fn() },
    customers: { retrieve: jest.fn(), update: jest.fn() },
    paymentMethods: { retrieve: jest.fn(), list: jest.fn(), detach: jest.fn() },
  };

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        CancelStripeSubscriptionUseCase,
        RemovePaymentMethodUseCase,
        SetDefaultPaymentMethodUseCase,
      ],
    })
      .overrideProvider('STRIPE_CLIENT')
      .useValue(stripe)
      .compile();

    cancel = module.get(CancelStripeSubscriptionUseCase);
    removePm = module.get(RemovePaymentMethodUseCase);
    setDefaultPm = module.get(SetDefaultPaymentMethodUseCase);
  });

  afterAll(() => module.close());

  beforeEach(() => jest.resetAllMocks());

  const linkedOrg = () =>
    createOrgWithSubscription({ subscription: stripeLinkedSubscription() });

  describe('cancel', () => {
    it('asks Stripe to cancel at period end; access stays until Stripe says otherwise', async () => {
      const { organization, subscription } = await linkedOrg();
      stripe.subscriptions.update.mockResolvedValue(
        buildStripeSubscription({
          id: subscription.providerSubscriptionId!,
          cancel_at_period_end: true,
        }),
      );

      await cancel.execute({ organizationId: organization.id });

      expect(stripe.subscriptions.update).toHaveBeenCalledWith(
        subscription.providerSubscriptionId,
        { cancel_at_period_end: true },
      );
      // never canceled immediately: the customer paid for the period
      expect(stripe.subscriptions.update).toHaveBeenCalledTimes(1);
      expect((await reloadSubscription(subscription.id))!.status).toBe(
        SubscriptionStatus.ACTIVE,
      );
    });

    it('turns Stripe errors into a 400 and leaves the row untouched', async () => {
      const { organization, subscription } = await linkedOrg();
      stripe.subscriptions.update.mockRejectedValue(
        stripeError('api_connection_error', 'ETIMEDOUT'),
      );

      await expect(
        cancel.execute({ organizationId: organization.id }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.stripe.cancelFailed',
      });
      expect(await reloadSubscription(subscription.id)).toMatchObject({
        status: SubscriptionStatus.ACTIVE,
        canceledAt: null,
      });
    });

    it('refuses trial (non-Stripe) subscriptions and unknown orgs', async () => {
      const { organization } = await createOrgWithSubscription({
        subscription: { status: SubscriptionStatus.TRIAL },
      });

      await expect(
        cancel.execute({ organizationId: organization.id }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.stripe.notStripePaymentProvider',
      });
      await expect(
        cancel.execute({
          organizationId: '00000000-0000-4000-8000-000000000000',
        }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.subscriptions.notFound',
      });
      expect(stripe.subscriptions.update).not.toHaveBeenCalled();
    });

    it("cancels the caller's Stripe subscription, never another org's", async () => {
      const mine = await linkedOrg();
      const other = await linkedOrg();
      stripe.subscriptions.update.mockResolvedValue({});

      await cancel.execute({ organizationId: mine.organization.id });

      expect(stripe.subscriptions.update).toHaveBeenCalledWith(
        mine.subscription.providerSubscriptionId,
        expect.anything(),
      );
      expect(stripe.subscriptions.update).not.toHaveBeenCalledWith(
        other.subscription.providerSubscriptionId,
        expect.anything(),
      );
    });
  });

  describe('remove payment method', () => {
    const setup = async ({
      defaultPm = 'pm_default',
      cards = ['pm_default', 'pm_other'],
    } = {}) => {
      const { organization, subscription } = await linkedOrg();
      const customer = subscription.stripeCustomerId!;
      stripe.paymentMethods.retrieve.mockImplementation(async (id: string) => ({
        id,
        customer: cards.includes(id) ? customer : 'cus_someone_else',
      }));
      stripe.customers.retrieve.mockResolvedValue({
        id: customer,
        invoice_settings: { default_payment_method: defaultPm },
      });
      stripe.paymentMethods.list.mockResolvedValue({
        data: cards.map((id) => ({ id })),
      });
      stripe.paymentMethods.detach.mockResolvedValue({});
      return { organizationId: organization.id, customer };
    };

    it('detaches a secondary card', async () => {
      const { organizationId } = await setup();

      await expect(
        removePm.execute({ organizationId, paymentMethodId: 'pm_other' }),
      ).resolves.toEqual({ success: true, paymentMethodId: 'pm_other' });
      expect(stripe.paymentMethods.detach).toHaveBeenCalledWith('pm_other');
    });

    it('refuses to remove the default card', async () => {
      const { organizationId } = await setup();

      await expect(
        removePm.execute({ organizationId, paymentMethodId: 'pm_default' }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.stripe.cannotRemoveDefaultPaymentMethod',
      });
      expect(stripe.paymentMethods.detach).not.toHaveBeenCalled();
    });

    it('refuses to remove the default card when Stripe returns it expanded', async () => {
      const { organizationId, customer } = await setup();
      stripe.customers.retrieve.mockResolvedValue({
        id: customer,
        invoice_settings: { default_payment_method: { id: 'pm_default' } },
      });

      await expect(
        removePm.execute({ organizationId, paymentMethodId: 'pm_default' }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.stripe.cannotRemoveDefaultPaymentMethod',
      });
      expect(stripe.paymentMethods.detach).not.toHaveBeenCalled();
    });

    it('refuses to remove the last card even if it is not the default', async () => {
      const { organizationId } = await setup({
        defaultPm: 'pm_gone',
        cards: ['pm_only'],
      });

      await expect(
        removePm.execute({ organizationId, paymentMethodId: 'pm_only' }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.stripe.cannotRemoveOnlyPaymentMethod',
      });
      expect(stripe.paymentMethods.detach).not.toHaveBeenCalled();
    });

    it("refuses a card that belongs to another customer (another org's card)", async () => {
      const { organizationId } = await setup();

      await expect(
        removePm.execute({ organizationId, paymentMethodId: 'pm_foreign' }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.stripe.paymentMethodNotOwned',
      });
      expect(stripe.paymentMethods.detach).not.toHaveBeenCalled();
    });

    it('404s when the Stripe customer was deleted', async () => {
      const { organizationId } = await setup();
      stripe.customers.retrieve.mockResolvedValue({ deleted: true });

      await expect(
        removePm.execute({ organizationId, paymentMethodId: 'pm_other' }),
      ).rejects.toMatchObject({
        status: 404,
        code: 'errors.stripe.customerDeleted',
      });
      expect(stripe.paymentMethods.detach).not.toHaveBeenCalled();
    });
  });

  describe('set default payment method', () => {
    it('updates the customer and the subscription default', async () => {
      const { organization, subscription } = await linkedOrg();
      stripe.paymentMethods.retrieve.mockResolvedValue({
        id: 'pm_new',
        customer: subscription.stripeCustomerId,
      });

      await setDefaultPm.execute({
        organizationId: organization.id,
        paymentMethodId: 'pm_new',
      });

      expect(stripe.customers.update).toHaveBeenCalledWith(
        subscription.stripeCustomerId,
        { invoice_settings: { default_payment_method: 'pm_new' } },
      );
      expect(stripe.subscriptions.update).toHaveBeenCalledWith(
        subscription.providerSubscriptionId,
        { default_payment_method: 'pm_new' },
      );
    });

    it("refuses another customer's card", async () => {
      const { organization } = await linkedOrg();
      stripe.paymentMethods.retrieve.mockResolvedValue({
        id: 'pm_foreign',
        customer: 'cus_someone_else',
      });

      await expect(
        setDefaultPm.execute({
          organizationId: organization.id,
          paymentMethodId: 'pm_foreign',
        }),
      ).rejects.toMatchObject({
        status: 400,
        code: 'errors.stripe.paymentMethodNotOwned',
      });
      expect(stripe.customers.update).not.toHaveBeenCalled();
    });
  });
});
