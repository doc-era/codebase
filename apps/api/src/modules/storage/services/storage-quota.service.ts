import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import Subscription from '../../../database/models/subscription.model';
import StorageFile from '../../../database/models/storage-file.model';
import { notPurgedStorageFile } from '../../../shared/utils/purged-documents';

const STORAGE_LIMIT_BYTES = 40 * 1024 * 1024 * 1024; // 40GB in bytes

/**
 * Storage cap for organizations without a Stripe subscription (the trial):
 * 40 GiB of not-purged files. Shared by every path that stores a file.
 */
@Injectable()
export class StorageQuotaService {
  private readonly logger = new Logger(StorageQuotaService.name);

  constructor(
    @InjectModel(Subscription)
    private readonly subscriptionModel: typeof Subscription,
    @InjectModel(StorageFile)
    private readonly storageFileModel: typeof StorageFile,
  ) {}

  /** Throws 400 when storing `bytes` more would pass the trial limit. */
  async assertCanStore(
    organizationId: string,
    bytes: number,
    transaction?: Transaction,
  ): Promise<void> {
    // Check if organization has an active Stripe subscription
    const subscription = await this.subscriptionModel.findOne({
      where: { organizationId },
      attributes: ['providerSubscriptionId'],
      transaction,
    });

    // If organization has a Stripe subscription, skip the limit check
    if (subscription?.providerSubscriptionId) {
      this.logger.debug(
        `Organization ${organizationId} has active Stripe subscription, skipping storage limit check`,
      );
      return;
    }

    this.logger.debug(
      `Checking storage limit for organization ${organizationId} without Stripe subscription`,
    );

    // Calculate current storage for this organization
    const result = await this.storageFileModel.findOne({
      attributes: [[Sequelize.fn('SUM', Sequelize.col('size')), 'totalSize']],
      // Same total as CalculateStorageUseCase: purged files don't count.
      where: {
        organizationId,
        id: notPurgedStorageFile(),
      },
      raw: true,
      transaction,
    });

    const currentStorageBytes = parseInt((result as any)?.totalSize || '0', 10);
    const totalStorageBytes = currentStorageBytes + bytes;
    const totalStorageGB = (totalStorageBytes / (1024 * 1024 * 1024)).toFixed(
      2,
    );

    this.logger.debug(
      `Organization ${organizationId} current storage: ${(currentStorageBytes / (1024 * 1024 * 1024)).toFixed(2)}GB, new file: ${(bytes / (1024 * 1024)).toFixed(2)}MB, total would be: ${totalStorageGB}GB`,
    );

    // Check if the upload would exceed the limit
    if (totalStorageBytes > STORAGE_LIMIT_BYTES) {
      this.logger.warn(
        `Upload blocked: Organization ${organizationId} would exceed 40GB storage limit (${totalStorageGB}GB)`,
      );
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.storage.trialLimit',
      );
    }
  }
}
