import { Injectable, Logger, Inject, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Stripe from 'stripe';
import Organization from '../../../../../database/models/organization.model';
import Subscription from '../../../../../database/models/subscription.model';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';
import { AppException } from '../../../../../shared/i18n/app.exception';

interface Params {
  organizationId: string;
}

interface Response {
  organizationId: string;
  meterEventId: string;
  reportedAt: Date;
}

@Injectable()
export class ReportDocumentSignedToStripeUseCase {
  private readonly logger = new Logger(
    ReportDocumentSignedToStripeUseCase.name,
  );

  constructor(
    @Inject('STRIPE_CLIENT') private readonly stripeClient: Stripe,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    @InjectModel(Subscription)
    private readonly subscriptionModel: typeof Subscription,
  ) {}

  async execute(params: Params): Promise<Response | null> {
    const { organizationId } = params;

    this.logger.log(
      `Reporting document signed to Stripe for organization ${organizationId}`,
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
        event_name: 'documents_signed',
        payload: {
          stripe_customer_id: subscription.stripeCustomerId,
        },
        timestamp: Math.floor(Date.now() / 1000),
      });

      this.logger.log(
        `Reported document signed to Stripe for organization ${organizationId}`,
      );

      return {
        organizationId,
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
