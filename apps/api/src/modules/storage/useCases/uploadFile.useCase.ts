import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';
import { SaveFileRecordUseCase } from './saveFileRecord.useCase';
import { randomUUID } from 'crypto';
import { Transaction } from 'sequelize';
import { StorageQuotaService } from '../services/storage-quota.service';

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
    private storageQuotaService: StorageQuotaService,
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
      throw new AppException(HttpStatus.BAD_REQUEST, 'errors.storage.noFile');
    }

    // Check storage limit for organizations without active Stripe subscription
    if (organizationId) {
      await this.storageQuotaService.assertCanStore(organizationId, file.size);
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
}
