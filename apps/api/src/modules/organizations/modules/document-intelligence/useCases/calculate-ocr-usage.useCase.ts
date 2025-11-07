import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import Organization from '../../../../../database/models/organization.model';
import OcrUsageRecord from '../../../../../database/models/ocr-usage-record.model';
import Subscription from '../../../../../database/models/subscription.model';
import { Op } from 'sequelize';

interface Params {
  organizationId: string;
}

type Response = {
  organizationId: string;
  totalPages: number;
  documentCount: number;
  lastProcessedAt: Date | null;
};

type OcrUsageAggregateResult = {
  totalPages: string | null;
  documentCount: string | null;
  lastProcessedAt: Date | null;
};

@Injectable()
export class CalculateOcrUsageUseCase {
  private readonly logger = new Logger(CalculateOcrUsageUseCase.name);

  constructor(
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    @InjectModel(OcrUsageRecord)
    private readonly ocrUsageRecordModel: typeof OcrUsageRecord,
    @InjectModel(Subscription)
    private readonly subscriptionModel: typeof Subscription,
  ) {}

  async execute(params: Params): Promise<Response> {
    const { organizationId } = params;

    this.logger.log(`Calculating OCR usage for organization ${organizationId}`);

    // Check if organization exists
    const organization = await this.organizationModel.findByPk(organizationId);

    if (!organization) {
      throw new NotFoundException(`Organization ${organizationId} not found`);
    }

    // Get subscription to determine billing period
    const subscription = await this.subscriptionModel.findOne({
      where: { organizationId },
    });

    if (!subscription) {
      this.logger.warn(
        `No subscription found for organization ${organizationId}`,
      );
      return {
        organizationId,
        totalPages: 0,
        documentCount: 0,
        lastProcessedAt: null,
      };
    }

    // Determine billing period
    const now = new Date();
    const periodStart =
      subscription.currentPeriodStart || subscription.trialStartsAt || now;
    const periodEnd =
      subscription.currentPeriodEnd || subscription.trialEndsAt || now;

    // Calculate total pages processed for this organization in current billing period
    const result = await this.ocrUsageRecordModel.findOne({
      attributes: [
        [Sequelize.fn('SUM', Sequelize.col('page_count')), 'totalPages'],
        [Sequelize.fn('COUNT', Sequelize.col('id')), 'documentCount'],
        [Sequelize.fn('MAX', Sequelize.col('processed_at')), 'lastProcessedAt'],
      ],
      where: {
        organizationId,
        processedAt: {
          [Op.gte]: periodStart,
          [Op.lte]: periodEnd,
        },
      },
      raw: true,
    });

    const aggregateResult = result as unknown as OcrUsageAggregateResult;
    const totalPages = parseInt(aggregateResult?.totalPages || '0', 10);
    const documentCount = parseInt(aggregateResult?.documentCount || '0', 10);
    const lastProcessedAt = aggregateResult?.lastProcessedAt || null;

    this.logger.log(
      `Organization ${organizationId} processed ${totalPages} pages across ${documentCount} documents in current billing period`,
    );

    return {
      organizationId,
      totalPages,
      documentCount,
      lastProcessedAt,
    };
  }
}
