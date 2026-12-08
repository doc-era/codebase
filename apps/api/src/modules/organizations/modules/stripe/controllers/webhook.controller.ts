import {
  Controller,
  Post,
  Req,
  Headers,
  HttpCode,
  HttpStatus,
  Logger,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Request } from 'express';
import Stripe from 'stripe';
import { SyncStripeSubscriptionUseCase } from '../useCases/syncStripeSubscription.useCase';
import { ProcessStripeInvoicePaymentUseCase } from '../useCases/processStripeInvoicePayment.useCase';
import { ConfigService } from '@nestjs/config';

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
      throw new BadRequestException('Missing stripe-signature header');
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
      throw new BadRequestException('Invalid webhook signature');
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
      this.logger.error(
        `Failed to sync subscription ${subscription.id}: ${error}`,
      );
    }
  }

  private async handleSubscriptionDeleted(subscription: Stripe.Subscription) {
    this.logger.log(`Subscription deleted: ${subscription.id}`);

    try {
      await this.syncStripeSubscriptionUseCase.execute({
        stripeSubscriptionId: subscription.id,
      });
    } catch (error) {
      this.logger.error(
        `Failed to sync deleted subscription ${subscription.id}: ${error}`,
      );
    }
  }

  private async handleTrialWillEnd(subscription: Stripe.Subscription) {
    this.logger.log(`Trial will end soon for subscription: ${subscription.id}`);

    // TODO: Send email notification to customer
    // This can be implemented later using the email module
  }

  private async handleInvoicePaymentSucceeded(invoice: Stripe.Invoice) {
    this.logger.log(`Invoice payment succeeded: ${invoice.id}`);

    try {
      await this.processStripeInvoicePaymentUseCase.execute({ invoice });
      this.logger.log(`Payment record created for invoice ${invoice.id}`);
    } catch (error) {
      this.logger.error(
        `Failed to process payment for invoice ${invoice.id}: ${error}`,
      );
      // Don't throw error to avoid webhook retry
      // The payment can be synced later if needed
    }
  }

  private async handleInvoicePaymentFailed(invoice: Stripe.Invoice) {
    this.logger.log(`Invoice payment failed: ${invoice.id}`);

    try {
      // Process the failed payment to create a record with FAILED status
      await this.processStripeInvoicePaymentUseCase.execute({ invoice });
      this.logger.log(
        `Failed payment record created for invoice ${invoice.id}`,
      );

      // TODO: Send notification to customer about failed payment
      // This can be implemented later using the email module
    } catch (error) {
      this.logger.error(
        `Failed to process failed payment for invoice ${invoice.id}: ${error}`,
      );
    }
  }
}
