import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import Subscription from '../../../database/models/subscription.model';
import { PaymentProvider } from '../../../database/enums/PaymentProvider';
import { SubscriptionStatus } from '../../../database/enums/SubscriptionStatus';
import { ReportStorageToStripeUseCase } from '../../organizations/modules/stripe/useCases/report-storage-to-stripe.useCase';

interface Response {
  totalProcessed: number;
  successCount: number;
  errorCount: number;
  errors: Array<{ organizationId: string; error: string }>;
}

@Injectable()
export class ReportAllStorageUseCase {
  private readonly logger = new Logger(ReportAllStorageUseCase.name);

  constructor(
    @InjectModel(Subscription)
    private readonly subscriptionModel: typeof Subscription,
    private readonly reportStorageToStripeUseCase: ReportStorageToStripeUseCase,
  ) {}

  async execute(): Promise<Response> {
    this.logger.log('Starting storage reporting for all active subscriptions');

    // Get all active Stripe subscriptions
    const subscriptions = await this.subscriptionModel.findAll({
      where: {
        paymentProvider: PaymentProvider.STRIPE,
        status: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIAL],
      },
    });

    this.logger.log(
      `Found ${subscriptions.length} active Stripe subscriptions`,
    );

    let successCount = 0;
    let errorCount = 0;
    const errors: Array<{ organizationId: string; error: string }> = [];

    // Process each subscription
    for (const subscription of subscriptions) {
      try {
        await this.reportStorageToStripeUseCase.execute({
          organizationId: subscription.organizationId,
        });
        successCount++;
      } catch (error) {
        errorCount++;
        const errorMessage =
          error instanceof Error ? error.message : 'Unknown error';
        errors.push({
          organizationId: subscription.organizationId,
          error: errorMessage,
        });
        this.logger.error(
          `Failed to report storage for organization ${subscription.organizationId}: ${errorMessage}`,
        );
      }
    }

    this.logger.log(
      `Storage reporting complete: ${successCount} success, ${errorCount} errors`,
    );

    return {
      totalProcessed: subscriptions.length,
      successCount,
      errorCount,
      errors,
    };
  }
}
