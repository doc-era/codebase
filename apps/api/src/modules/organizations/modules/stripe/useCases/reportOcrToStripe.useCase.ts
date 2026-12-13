import { Injectable, Logger, Inject, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Stripe from 'stripe';
import Organization from '../../../../../database/models/organization.model';
import Subscription from '../../../../../database/models/subscription.model';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';
import { CalculateStorageUseCase } from '../../../../storage/useCases/calculate-storage.useCase';
import { AppException } from '../../../../../shared/i18n/app.exception';

interface Params {
  organizationId: string;
  /** Billed once: the meter event is keyed by it (see `identifier`). */
  documentVersionId: string;
  pageCount: number;
}

interface Response {
  organizationId: string;
  pageCount: number;
  meterEventId: string;
  reportedAt: Date;
}

@Injectable()
export class ReportOcrPagesToStripeUseCase {
  private readonly logger = new Logger(ReportOcrPagesToStripeUseCase.name);

  constructor(
    @Inject('STRIPE_CLIENT') private readonly stripeClient: Stripe,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    @InjectModel(Subscription)
    private readonly subscriptionModel: typeof Subscription,
    private readonly calculateStorageUseCase: CalculateStorageUseCase,
  ) {}

  async execute(params: Params): Promise<Response | null> {
    const { organizationId, documentVersionId, pageCount } = params;

    this.logger.log(
      `Reporting OCR pages usage to Stripe for organization ${organizationId} with ${pageCount} pages`,
    );

    // Check if organization exists
    const organization = await this.organizationModel.findByPk(organizationId);

    if (!organization) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.storage.organizationNotFound',
        { id: organizationId },
      );
    }

    // Get subscription
    const subscription = await this.subscriptionModel.findOne({
      where: { organizationId },
    });

    // Only subscriptions billed through Stripe are reported. Others (the
    // free trial every organization starts with, no provider yet) are not
    // billed: skipping is not an error, so it never fails the caller (OCR,
    // signing, storage job), and the usage is never sent to Stripe later.
    if (
      !subscription ||
      subscription.paymentProvider !== PaymentProvider.STRIPE ||
      !subscription.stripeCustomerId
    ) {
      this.logger.log(
        `Organization ${organizationId} is not billed through Stripe; usage not reported`,
      );
      return null;
    }

    // Report to Stripe via meter event
    try {
      const meterEvent = await this.stripeClient.billing.meterEvents.create({
        event_name: 'ocr_pages_processed',
        // Stripe drops a repeated identifier (rolling 24h+ window), so a
        // retry after a rolled-back transaction does not bill twice.
        identifier: `ocr-pages-${documentVersionId}`,
        payload: {
          stripe_customer_id: subscription.stripeCustomerId,
          value: String(Math.floor(pageCount)),
        },
        timestamp: Math.floor(Date.now() / 1000),
      });

      this.logger.log(
        `Reported ${pageCount} pages to Stripe meter for organization ${organizationId}`,
      );

      return {
        organizationId,
        pageCount,
        meterEventId: meterEvent.identifier,
        reportedAt: new Date(),
      };
    } catch (error) {
      this.logger.error(
        `Failed to report storage to Stripe: ${error}`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.stripe.usageReportFailed',
      );
    }
  }
}
