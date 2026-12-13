import { NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import Stripe from 'stripe';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { StripeWebhookController } from './webhook.controller';
import { NonRetryableWebhookError } from '../errors/non-retryable-webhook.error';

describe('StripeWebhookController', () => {
  const sync = { execute: jest.fn() };
  const processInvoice = { execute: jest.fn() };
  const constructEvent = jest.fn();

  const controller = new StripeWebhookController(
    { webhooks: { constructEvent } } as unknown as Stripe,
    sync as any,
    processInvoice as any,
    { get: () => 'whsec_test' } as unknown as ConfigService,
  );

  const deliver = (type: string, object: Record<string, unknown>) => {
    constructEvent.mockReturnValue({ type, data: { object } });
    return controller.handleWebhook(
      { rawBody: Buffer.from('{}') } as unknown as Request,
      'sig',
    );
  };

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('rejects a bad signature with 400', async () => {
    constructEvent.mockImplementation(() => {
      throw new Error('bad signature');
    });

    await expect(
      controller.handleWebhook({ body: {} } as Request, 'sig'),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.stripe.webhook.invalidSignature',
    });
  });

  it('rejects a missing signature header with 400', async () => {
    await expect(
      controller.handleWebhook({ body: {} } as Request, undefined as any),
    ).rejects.toMatchObject({
      status: 400,
      code: 'errors.stripe.webhook.missingSignature',
    });
  });

  describe('subscription events', () => {
    it.each(['customer.subscription.updated', 'customer.subscription.deleted'])(
      '%s acknowledges unknown subscriptions (no retry)',
      async (type) => {
        sync.execute.mockRejectedValue(
          new AppException(404, 'errors.stripe.localSubscriptionNotFound', {
            id: 'sub_1',
          }),
        );

        await expect(deliver(type, { id: 'sub_1' })).resolves.toEqual({
          received: true,
        });
      },
    );

    it.each(['customer.subscription.updated', 'customer.subscription.deleted'])(
      '%s does not swallow other not-found errors',
      async (type) => {
        const other = new AppException(404, 'errors.stripe.customerNotFound');
        sync.execute.mockRejectedValue(other);

        await expect(deliver(type, { id: 'sub_1' })).rejects.toBe(other);
      },
    );

    it.each(['customer.subscription.updated', 'customer.subscription.deleted'])(
      '%s propagates transient errors so Stripe retries',
      async (type) => {
        const failure = new Error('connection terminated');
        sync.execute.mockRejectedValue(failure);

        await expect(deliver(type, { id: 'sub_1' })).rejects.toBe(failure);
      },
    );
  });

  describe('invoice events', () => {
    const types = ['invoice.payment_succeeded', 'invoice.payment_failed'];

    it.each(types)('%s acknowledges non-retryable invoices', async (type) => {
      processInvoice.execute.mockRejectedValue(
        new NonRetryableWebhookError('no subscription'),
      );

      await expect(deliver(type, { id: 'in_1' })).resolves.toEqual({
        received: true,
      });
    });

    it.each(types)(
      '%s answers 503 while the local subscription is missing',
      async (type) => {
        processInvoice.execute.mockRejectedValue(
          new AppException(404, 'errors.stripe.invoiceSubscriptionNotFound', {
            id: 'sub_1',
          }),
        );

        await expect(deliver(type, { id: 'in_1' })).rejects.toBeInstanceOf(
          ServiceUnavailableException,
        );
      },
    );

    it.each([
      ['invoice.payment_succeeded', false],
      ['invoice.payment_failed', true],
    ])(
      '%s tells the use case whether the payment failed',
      async (type, failed) => {
        processInvoice.execute.mockResolvedValue({});

        await deliver(type, { id: 'in_1' });

        expect(processInvoice.execute).toHaveBeenCalledWith({
          invoice: { id: 'in_1' },
          paymentFailed: failed,
        });
      },
    );

    it.each(types)(
      '%s does not treat other not-found errors as a missing subscription',
      async (type) => {
        const other = new AppException(404, 'errors.stripe.customerNotFound');
        processInvoice.execute.mockRejectedValue(other);

        await expect(deliver(type, { id: 'in_1' })).rejects.toBe(other);

        const plain = new NotFoundException('x');
        processInvoice.execute.mockRejectedValue(plain);

        await expect(deliver(type, { id: 'in_1' })).rejects.toBe(plain);
      },
    );

    it.each(types)('%s propagates unknown errors', async (type) => {
      const failure = new Error('db down');
      processInvoice.execute.mockRejectedValue(failure);

      await expect(deliver(type, { id: 'in_1' })).rejects.toBe(failure);
    });

    it.each(types)('%s succeeds when processing succeeds', async (type) => {
      processInvoice.execute.mockResolvedValue({});

      await expect(deliver(type, { id: 'in_1' })).resolves.toEqual({
        received: true,
      });
      expect(processInvoice.execute).toHaveBeenCalledWith(
        expect.objectContaining({ invoice: { id: 'in_1' } }),
      );
    });
  });
});
