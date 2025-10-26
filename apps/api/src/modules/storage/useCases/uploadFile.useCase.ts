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

export type UploadFileUseCaseParams = {
  file: Express.Multer.File;
  folder: string;
  userId: string;
  organizationId?: string;
  transaction?: Transaction;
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

    const bucketName =
      this.configService.getOrThrow<string>('AWS_S3_BUCKET_NAME');

    const fileExtension = file.originalname.split('.').pop();
    const fileName = `${randomUUID()}.${fileExtension}`;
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
