import {
  Injectable,
  Logger,
  Inject,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Stripe from 'stripe';
import Organization from '../../../../../database/models/organization.model';
import Subscription from '../../../../../database/models/subscription.model';
import { PaymentProvider } from '../../../../../database/enums/PaymentProvider';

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

  async execute(params: Params): Promise<Response> {
    const { organizationId } = params;

    this.logger.log(
      `Reporting document signed to Stripe for organization ${organizationId}`,
    );

    // Check if organization exists
    const organization = await this.organizationModel.findByPk(organizationId);

    if (!organization) {
      throw new NotFoundException(`Organization ${organizationId} not found`);
    }

    // Get subscription
    const subscription = await this.subscriptionModel.findOne({
      where: { organizationId },
    });

    if (!subscription) {
      throw new NotFoundException(
        `No subscription found for organization ${organizationId}`,
      );
    }

    // Check if subscription uses Stripe
    if (subscription.paymentProvider !== PaymentProvider.STRIPE) {
      throw new BadRequestException(
        `Organization subscription does not use Stripe`,
      );
    }

    if (!subscription.stripeCustomerId) {
      throw new BadRequestException(
        `Subscription does not have Stripe customer ID`,
      );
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
      throw new BadRequestException('Failed to report storage usage to Stripe');
    }
  }
}
