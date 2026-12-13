import {
  Controller,
  Post,
  Req,
  Headers,
  HttpCode,
  HttpStatus,
  Logger,
  Inject,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Request } from 'express';
import Stripe from 'stripe';
import { SyncStripeSubscriptionUseCase } from '../useCases/syncStripeSubscription.useCase';
import { ProcessStripeInvoicePaymentUseCase } from '../useCases/processStripeInvoicePayment.useCase';
import { ConfigService } from '@nestjs/config';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { NonRetryableWebhookError } from '../errors/non-retryable-webhook.error';

@ApiTags('Stripe Webhooks')
@SkipThrottle()
@Controller('stripe/webhook')
export class StripeWebhookController {
  private readonly logger = new Logger(StripeWebhookController.name);
  private readonly webhookSecret: string;

  constructor(
    @Inject('STRIPE_CLIENT') private readonly stripeClient: Stripe,
    private readonly syncStripeSubscriptionUseCase: SyncStripeSubscriptionUseCase,
    private readonly processStripeInvoicePaymentUseCase: ProcessStripeInvoicePaymentUseCase,
    private readonly configService: ConfigService,
  ) {
    this.webhookSecret =
      this.configService.get<string>('STRIPE_WEBHOOK_SECRET') || '';
  }

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Webhook do Stripe',
    description:
      'Recebe eventos do Stripe e processa atualizações de assinatura',
  })
  @ApiResponse({
    status: 200,
    description: 'Webhook processado com sucesso',
  })
  @ApiResponse({
    status: 400,
    description: 'Assinatura do webhook inválida',
  })
  async handleWebhook(
    @Req() request: Request,
    @Headers('stripe-signature') signature: string,
  ) {
    if (!signature) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.stripe.webhook.missingSignature',
      );
    }

    let event: Stripe.Event;

    try {
      // Get raw body (must be configured in main.ts)
      const rawBody = (request as any).rawBody || request.body;

      event = this.stripeClient.webhooks.constructEvent(
        rawBody,
        signature,
        this.webhookSecret,
      );
    } catch (err) {
      this.logger.error(`Webhook signature verification failed: ${err}`);
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.stripe.webhook.invalidSignature',
      );
    }

    this.logger.log(`Processing webhook event: ${event.type}`);

    // Handle different event types
    try {
      switch (event.type) {
        case 'customer.subscription.created':
        case 'customer.subscription.updated':
          await this.handleSubscriptionUpdated(
            event.data.object as Stripe.Subscription,
          );
          break;

        case 'customer.subscription.deleted':
          await this.handleSubscriptionDeleted(
            event.data.object as Stripe.Subscription,
          );
          break;

        case 'customer.subscription.trial_will_end':
          await this.handleTrialWillEnd(
            event.data.object as Stripe.Subscription,
          );
          break;

        case 'invoice.payment_succeeded':
          await this.handleInvoicePaymentSucceeded(
            event.data.object as Stripe.Invoice,
          );
          break;

        case 'invoice.payment_failed':
          await this.handleInvoicePaymentFailed(
            event.data.object as Stripe.Invoice,
          );
          break;

        default:
          this.logger.warn(`Unhandled event type: ${event.type}`);
      }

      return { received: true };
    } catch (error) {
      this.logger.error(`Error processing webhook: ${error}`);
      throw error;
    }
  }

  /*
   * Error policy: Stripe retries any non-2xx response (with backoff, for up
   * to three days), so errors must only be swallowed when a retry can never
   * succeed. Those are logged and answered with 200; everything else
   * (database or Stripe API failures, bugs) propagates as a 5xx.
   */

  private async handleSubscriptionUpdated(subscription: Stripe.Subscription) {
    this.logger.log(
      `Subscription updated: ${subscription.id}, status: ${subscription.status}`,
    );

    try {
      await this.syncStripeSubscriptionUseCase.execute({
        stripeSubscriptionId: subscription.id,
        webhookSubscription: subscription,
      });
    } catch (error) {
      this.ignoreUnknownSubscription(error, subscription.id);
    }
  }

  private async handleSubscriptionDeleted(subscription: Stripe.Subscription) {
    this.logger.log(`Subscription deleted: ${subscription.id}`);

    try {
      await this.syncStripeSubscriptionUseCase.execute({
        stripeSubscriptionId: subscription.id,
      });
    } catch (error) {
      this.ignoreUnknownSubscription(error, subscription.id);
    }
  }

  /**
   * A subscription with no local row was not created through Docera (the
   * local row is written by the create-subscription flow, which syncs its
   * own state), so retrying the event cannot help.
   */
  private ignoreUnknownSubscription(error: unknown, subscriptionId: string) {
    if (
      error instanceof AppException &&
      error.code === 'errors.stripe.localSubscriptionNotFound'
    ) {
      this.logger.warn(
        `Ignoring event for unknown subscription ${subscriptionId}: ${error.message}`,
      );
      return;
    }

    this.logger.error(
      `Failed to sync subscription ${subscriptionId}: ${error}`,
    );
    throw error;
  }

  private async handleTrialWillEnd(subscription: Stripe.Subscription) {
    this.logger.log(`Trial will end soon for subscription: ${subscription.id}`);

    // TODO: Send email notification to customer
    // This can be implemented later using the email module
  }

  private async handleInvoicePaymentSucceeded(invoice: Stripe.Invoice) {
    this.logger.log(`Invoice payment succeeded: ${invoice.id}`);

    await this.processInvoice(invoice);
  }

  private async handleInvoicePaymentFailed(invoice: Stripe.Invoice) {
    this.logger.log(`Invoice payment failed: ${invoice.id}`);

    // Records the payment with FAILED status
    await this.processInvoice(invoice, { paymentFailed: true });

    // TODO: Send notification to customer about failed payment
    // This can be implemented later using the email module
  }

  private async processInvoice(
    invoice: Stripe.Invoice,
    { paymentFailed = false }: { paymentFailed?: boolean } = {},
  ) {
    try {
      await this.processStripeInvoicePaymentUseCase.execute({
        invoice,
        paymentFailed,
      });
      this.logger.log(`Payment record saved for invoice ${invoice.id}`);
    } catch (error) {
      if (error instanceof NonRetryableWebhookError) {
        this.logger.warn(`Ignoring invoice ${invoice.id}: ${error.message}`);
        return;
      }

      this.logger.error(
        `Failed to process payment for invoice ${invoice.id}: ${error}`,
      );

      // The local subscription row may not be committed yet (the invoice
      // event can arrive before the create-subscription request finishes):
      // answer 503 so Stripe delivers the event again later.
      if (
        error instanceof AppException &&
        error.code === 'errors.stripe.invoiceSubscriptionNotFound'
      ) {
        throw new ServiceUnavailableException(error.message);
      }

      throw error;
    }
  }
}
