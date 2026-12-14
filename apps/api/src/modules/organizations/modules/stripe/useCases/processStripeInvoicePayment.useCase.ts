import { Injectable, Logger, Inject, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Stripe from 'stripe';
import { UniqueConstraintError } from 'sequelize';
import Payment from '../../../../../database/models/payment.model';
import Subscription from '../../../../../database/models/subscription.model';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';
import { PaymentStatus } from '../../../../../database/enums/PaymentStatus';
import { NonRetryableWebhookError } from '../errors/non-retryable-webhook.error';
import { AppException } from '../../../../../shared/i18n/app.exception';

interface Params {
  invoice: Stripe.Invoice;
  /**
   * From invoice.payment_failed: the attempt failed although the invoice is
   * still `open` (Stripe retries it), so the payment is FAILED, not PENDING.
   */
  paymentFailed?: boolean;
}

@Injectable()
export class ProcessStripeInvoicePaymentUseCase {
  private readonly logger = new Logger(ProcessStripeInvoicePaymentUseCase.name);

  constructor(
    @Inject('STRIPE_CLIENT') private readonly stripeClient: Stripe,
    @InjectModel(Payment)
    private readonly paymentModel: typeof Payment,
    @InjectModel(Subscription)
    private readonly subscriptionModel: typeof Subscription,
  ) {}

  async execute(params: Params): Promise<Payment> {
    const { invoice, paymentFailed = false } = params;

    this.logger.log(`Processing invoice payment: ${invoice.id}`);

    // Find subscription by Stripe subscription ID
    const subscriptionRef =
      invoice.lines?.data?.[0]?.parent?.subscription_item_details?.subscription;
    const subscriptionId =
      typeof subscriptionRef === 'string'
        ? subscriptionRef
        : (subscriptionRef as any)?.id;

    if (!subscriptionId) {
      throw new NonRetryableWebhookError(
        `No subscription found for invoice ${invoice.id}`,
      );
    }

    const subscription = await this.subscriptionModel.findOne({
      where: {
        providerSubscriptionId: subscriptionId,
        paymentProvider: PaymentProvider.STRIPE,
      },
    });

    if (!subscription) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.stripe.invoiceSubscriptionNotFound',
        { id: subscriptionId },
      );
    }

    // Check if payment already exists to avoid duplicates
    const existingPayment = await this.paymentModel.findOne({
      where: {
        providerPaymentId: invoice.id,
        paymentProvider: PaymentProvider.STRIPE,
      },
    });

    if (existingPayment) {
      this.logger.log(
        `Payment already exists for invoice ${invoice.id}, updating status`,
      );
      return this.updateExistingPayment(
        existingPayment,
        invoice,
        paymentFailed,
      );
    }

    // Get payment method info
    let paymentMethod = 'unknown';
    const invoiceWithCharge = invoice as any;

    if (invoiceWithCharge.charge) {
      const chargeId =
        typeof invoiceWithCharge.charge === 'string'
          ? invoiceWithCharge.charge
          : invoiceWithCharge.charge.id;
      try {
        const charge = await this.stripeClient.charges.retrieve(chargeId);
        if (charge.payment_method_details?.card) {
          const card = charge.payment_method_details.card;
          paymentMethod = `${card.brand} •••• ${card.last4}`;
        }
      } catch (error) {
        this.logger.warn(
          `Failed to retrieve charge details for ${chargeId}: ${error}`,
        );
      }
    }

    // Determine period from invoice lines or subscription
    const periodStart = invoice.period_start
      ? new Date(invoice.period_start * 1000)
      : subscription.currentPeriodStart || new Date();

    const periodEnd = invoice.period_end
      ? new Date(invoice.period_end * 1000)
      : subscription.currentPeriodEnd || new Date();

    const paymentStatus = paymentStatusOf(invoice, paymentFailed);

    // Create new payment record. Stripe can deliver the same invoice event
    // twice at the same time; the unique (payment_provider,
    // provider_payment_id) index lets only one insert win and the other
    // falls back to updating that row.
    let payment: Payment;
    try {
      payment = await this.paymentModel.create({
        subscriptionId: subscription.id,
        paymentProvider: PaymentProvider.STRIPE,
        providerPaymentId: invoice.id,
        amount: invoice.amount_paid / 100, // Convert from cents to dollars
        currency: invoice.currency.toUpperCase(),
        status: paymentStatus,
        paymentMethod,
        paidAt: invoice.status_transitions?.paid_at
          ? new Date(invoice.status_transitions.paid_at * 1000)
          : null,
        periodStart,
        periodEnd,
        metadata: {
          invoiceNumber: invoice.number,
          hostedInvoiceUrl: invoice.hosted_invoice_url,
          invoicePdf: invoice.invoice_pdf,
          customerId: invoice.customer,
          invoiceStatus: invoice.status,
        },
      });
    } catch (error) {
      if (!(error instanceof UniqueConstraintError)) throw error;

      const winner = await this.paymentModel.findOne({
        where: {
          providerPaymentId: invoice.id,
          paymentProvider: PaymentProvider.STRIPE,
        },
      });
      if (!winner) throw error;

      this.logger.log(
        `Payment for invoice ${invoice.id} was created concurrently, updating it`,
      );
      return this.updateExistingPayment(winner, invoice, paymentFailed);
    }

    this.logger.log(
      `Created payment record ${payment.id} for invoice ${invoice.id}`,
    );

    return payment;
  }

  private async updateExistingPayment(
    existingPayment: Payment,
    invoice: Stripe.Invoice,
    paymentFailed: boolean,
  ): Promise<Payment> {
    // "paid" is final for a Stripe invoice: an older event (e.g. the
    // payment_failed of an earlier attempt) delivered late must not undo it.
    if (
      existingPayment.status === PaymentStatus.PAID &&
      invoice.status !== 'paid'
    ) {
      this.logger.log(
        `Ignoring stale ${invoice.status} event for paid invoice ${invoice.id}`,
      );
      return existingPayment;
    }

    existingPayment.status = paymentStatusOf(invoice, paymentFailed);
    existingPayment.paidAt = invoice.status_transitions?.paid_at
      ? new Date(invoice.status_transitions.paid_at * 1000)
      : null;
    existingPayment.amount = invoice.amount_paid / 100; // Convert from cents
    existingPayment.metadata = {
      invoiceNumber: invoice.number,
      hostedInvoiceUrl: invoice.hosted_invoice_url,
      invoicePdf: invoice.invoice_pdf,
      invoiceStatus: invoice.status,
    };

    await existingPayment.save();
    return existingPayment;
  }
}

const paymentStatusOf = (
  invoice: Stripe.Invoice,
  paymentFailed: boolean,
): PaymentStatus =>
  paymentFailed && invoice.status === 'open'
    ? PaymentStatus.FAILED
    : mapInvoiceStatus(invoice.status);

const mapInvoiceStatus = (status: Stripe.Invoice['status']): PaymentStatus => {
  switch (status) {
    case 'paid':
      return PaymentStatus.PAID;
    case 'open':
    case 'draft':
      return PaymentStatus.PENDING;
    case 'void':
      return PaymentStatus.CANCELED;
    case 'uncollectible':
      return PaymentStatus.FAILED;
    default:
      return PaymentStatus.PENDING;
  }
};
