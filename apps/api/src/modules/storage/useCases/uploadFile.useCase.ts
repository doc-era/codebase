import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';
import { SaveFileRecordUseCase } from './saveFileRecord.useCase';
import { randomUUID } from 'crypto';
import { Transaction } from 'sequelize';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import Subscription from '../../../database/models/subscription.model';
import StorageFile from '../../../database/models/storage-file.model';
import { notPurgedStorageFile } from '../../../shared/utils/purged-documents';

export type UploadFileUseCaseParams = {
  file: Express.Multer.File;
  folder: string;
  userId?: string;
  organizationId?: string;
  transaction?: Transaction;
};

/**
 * The file name's extension (with the dot) when it is a plain one, otherwise
 * none. The name comes from the client; only letters and digits may reach the
 * S3 key, so separators, `..` or control characters cannot shape it.
 */
const extensionOf = (name: string): string => {
  const match = /\.([A-Za-z0-9]{1,16})$/.exec(name);
  return match ? `.${match[1]}` : '';
};

export type UploadFileUseCaseResponse = {
  id: string;
  key: string;
  originalFilename?: string;
  size: number;
  mimeType: string;
};

@Injectable()
export class UploadFileUseCase
  implements IUseCase<UploadFileUseCaseParams, UploadFileUseCaseResponse>
{
  private readonly logger = new Logger(UploadFileUseCase.name);

  constructor(
    @Inject('S3_CLIENT') private s3Client: S3Client,
    private configService: ConfigService,
    private saveFileRecordUseCase: SaveFileRecordUseCase,
    @InjectModel(Subscription)
    private subscriptionModel: typeof Subscription,
    @InjectModel(StorageFile)
    private storageFileModel: typeof StorageFile,
  ) {}

  async execute({
    file,
    folder,
    userId,
    organizationId,
    transaction,
  }: UploadFileUseCaseParams): Promise<UploadFileUseCaseResponse> {
    if (!file) {
      this.logger.error('No file provided');
      throw new BadRequestException('No file provided');
    }

    // Check storage limit for organizations without active Stripe subscription
    if (organizationId) {
      await this.checkStorageLimit(organizationId, file.size);
    }

    const bucketName =
      this.configService.getOrThrow<string>('AWS_S3_BUCKET_NAME');

    const fileName = `${randomUUID()}${extensionOf(file.originalname)}`;
    const key = userId
      ? `${folder}/${userId}/${fileName}`
      : `${folder}/${fileName}`;

    const command = new PutObjectCommand({
      Bucket: bucketName,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype,
      ContentLength: file.size,
    });

    await this.s3Client.send(command);

    // Save file record to database
    const savedFile = await this.saveFileRecordUseCase.execute({
      key,
      originalFilename: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      folder,
      organizationId,
      uploadedBy: userId,
      transaction,
    });

    return savedFile;
  }

  private async checkStorageLimit(
    organizationId: string,
    newFileSize: number,
  ): Promise<void> {
    const STORAGE_LIMIT_BYTES = 40 * 1024 * 1024 * 1024; // 40GB in bytes

    // Check if organization has an active Stripe subscription
    const subscription = await this.subscriptionModel.findOne({
      where: { organizationId },
      attributes: ['providerSubscriptionId'],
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
    });

    const currentStorageBytes = parseInt((result as any)?.totalSize || '0', 10);
    const totalStorageBytes = currentStorageBytes + newFileSize;
    const totalStorageGB = (totalStorageBytes / (1024 * 1024 * 1024)).toFixed(
      2,
    );

    this.logger.debug(
      `Organization ${organizationId} current storage: ${(currentStorageBytes / (1024 * 1024 * 1024)).toFixed(2)}GB, new file: ${(newFileSize / (1024 * 1024)).toFixed(2)}MB, total would be: ${totalStorageGB}GB`,
    );

    // Check if the upload would exceed the limit
    if (totalStorageBytes > STORAGE_LIMIT_BYTES) {
      this.logger.warn(
        `Upload blocked: Organization ${organizationId} would exceed 40GB storage limit (${totalStorageGB}GB)`,
      );
      throw new BadRequestException(
        'Seu período trial atingiu o limite de 40GB. Ative uma assinatura para continuar.',
      );
    }
  }
}
