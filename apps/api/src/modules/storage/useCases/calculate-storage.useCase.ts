import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import Organization from '../../../database/models/organization.model';
import StorageFile from '../../../database/models/storage-file.model';
import { notPurgedStorageFile } from '../../../shared/utils/purged-documents';

interface Params {
  organizationId: string;
}

type Response = {
  organizationId: string;
  storageBytes: number;
  storageGB: number;
  fileCount: number;
  lastSyncAt: Date;
};

@Injectable()
export class CalculateStorageUseCase {
  private readonly logger = new Logger(CalculateStorageUseCase.name);

  constructor(
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    @InjectModel(StorageFile)
    private readonly storageFileModel: typeof StorageFile,
  ) {}

  async execute(params: Params): Promise<Response> {
    const { organizationId } = params;

    this.logger.debug(`Calculating storage for organization ${organizationId}`);

    // Check if organization exists
    const organization = await this.organizationModel.findByPk(organizationId);

    if (!organization) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.storage.organizationNotFound',
        { id: organizationId },
      );
    }

    // Calculate total storage for this organization. Files of purged
    // documents stay in S3 (signing evidence) but are not billed: the
    // organization deleted them.
    const result = await this.storageFileModel.findOne({
      attributes: [
        [Sequelize.fn('SUM', Sequelize.col('size')), 'totalSize'],
        [Sequelize.fn('COUNT', Sequelize.col('id')), 'fileCount'],
      ],
      where: {
        organizationId,
        id: notPurgedStorageFile(),
      },
      raw: true,
    });

    const totalBytes = parseInt((result as any)?.totalSize || '0', 10);
    const fileCount = parseInt((result as any)?.fileCount || '0', 10);
    const totalGB = totalBytes / (1024 * 1024 * 1024); // Convert bytes to GB

    // Update organization storage
    organization.storageBytes = totalBytes;
    organization.lastStorageSyncAt = new Date();
    await organization.save();

    this.logger.log(
      `Organization ${organizationId} uses ${totalGB.toFixed(2)} GB (${fileCount} files)`,
    );

    return {
      organizationId,
      storageBytes: totalBytes,
      storageGB: parseFloat(totalGB.toFixed(2)),
      fileCount,
      lastSyncAt: organization.lastStorageSyncAt,
    };
  }
}
