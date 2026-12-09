import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import OcrUsageRecord from '../../../../../database/models/ocr-usage-record.model';
import Subscription from '../../../../../database/models/subscription.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { ReportOcrPagesToStripeUseCase } from '../../stripe/useCases/reportOcrToStripe.useCase';

type Params = {
  organizationId: string;
  documentVersionId: string;
  pageCount: number;
};

type Response = void;

@Injectable()
export class TrackOcrUsageUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(TrackOcrUsageUseCase.name);

  constructor(
    @InjectModel(OcrUsageRecord)
    private readonly ocrUsageRecordModel: typeof OcrUsageRecord,
    @InjectModel(Subscription)
    private readonly subscriptionModel: typeof Subscription,
    private readonly sequelize: Sequelize,
    private readonly reportOcrPagesToStripeUseCase: ReportOcrPagesToStripeUseCase,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { organizationId, documentVersionId, pageCount } = params;

    // Pages are billed once per document version: a redelivered or
    // re-processed version must not be reported to Stripe again.
    const alreadyTracked = await this.ocrUsageRecordModel.findOne({
      attributes: ['id'],
      where: { documentVersionId },
      transaction,
    });

    if (alreadyTracked) {
      this.logger.debug(
        `OCR usage for document version ${documentVersionId} already tracked`,
      );
      return;
    }

    // Get subscription to determine billing period
    const subscription = await this.subscriptionModel.findOne({
      where: { organizationId },
      transaction,
    });

    if (!subscription) {
      this.logger.warn(
        `No subscription found for organization ${organizationId}`,
      );
      return;
    }

    // Determine billing period
    const now = new Date();
    const periodStart =
      subscription.currentPeriodStart || subscription.trialStartsAt || now;
    const periodEnd =
      subscription.currentPeriodEnd || subscription.trialEndsAt || now;

    // Not reported (null) when the organization is not billed through Stripe,
    // e.g. during the free trial: the pages are only recorded here.
    const reported = await this.reportOcrPagesToStripeUseCase.execute({
      organizationId,
      documentVersionId,
      pageCount,
    });

    // Create usage record
    await this.ocrUsageRecordModel.create(
      {
        organizationId,
        documentVersionId,
        pageCount,
        processedAt: now,
        billingPeriodStart: periodStart,
        billingPeriodEnd: periodEnd,
        syncedToStripe: reported !== null,
      },
      { transaction },
    );

    this.logger.log(
      `Tracked OCR usage: ${pageCount} pages for organization ${organizationId}`,
    );
  }
}
