import { Injectable, Logger, Inject, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Stripe from 'stripe';
import Payment from '../../../../../database/models/payment.model';
import Subscription from '../../../../../database/models/subscription.model';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';
import { PaymentStatus } from '../../../../../database/enums/PaymentStatus';

interface Params {
  invoice: Stripe.Invoice;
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
    const { invoice } = params;

    this.logger.log(`Processing invoice payment: ${invoice.id}`);

    // Find subscription by Stripe subscription ID
    const subscriptionId =
      typeof invoice.lines.data[0].parent?.subscription_item_details
        ?.subscription === 'string'
        ? invoice.lines.data[0].parent?.subscription_item_details?.subscription
        : (
            invoice.lines.data[0].parent?.subscription_item_details
              ?.subscription as any
          )?.id;

    if (!subscriptionId) {
      throw new NotFoundException(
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
      throw new NotFoundException(
        `Subscription not found for Stripe subscription ${subscriptionId}`,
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

      // Map invoice status to payment status
      let paymentStatus: PaymentStatus;
      switch (invoice.status) {
        case 'paid':
          paymentStatus = PaymentStatus.PAID;
          break;
        case 'open':
        case 'draft':
          paymentStatus = PaymentStatus.PENDING;
          break;
        case 'void':
          paymentStatus = PaymentStatus.CANCELED;
          break;
        case 'uncollectible':
          paymentStatus = PaymentStatus.FAILED;
          break;
        default:
          paymentStatus = PaymentStatus.PENDING;
      }

      // Update existing payment
      existingPayment.status = paymentStatus;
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

    // Map invoice status to payment status
    let paymentStatus: PaymentStatus;
    switch (invoice.status) {
      case 'paid':
        paymentStatus = PaymentStatus.PAID;
        break;
      case 'open':
      case 'draft':
        paymentStatus = PaymentStatus.PENDING;
        break;
      case 'void':
        paymentStatus = PaymentStatus.CANCELED;
        break;
      case 'uncollectible':
        paymentStatus = PaymentStatus.FAILED;
        break;
      default:
        paymentStatus = PaymentStatus.PENDING;
    }

    // Create new payment record
    const payment = await this.paymentModel.create({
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

    this.logger.log(
      `Created payment record ${payment.id} for invoice ${invoice.id}`,
    );

    return payment;
  }
}
