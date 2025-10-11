import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';
import { GetFilePublicUrlUseCase } from './getFilePublicUrl.useCase';
import { randomUUID } from 'crypto';

export type UploadFileUseCaseParams = {
  file: Express.Multer.File;
  folder: string;
  userId: string;
};

export type UploadFileUseCaseResponse = {
  key: string;
  url: string;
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
    private getFilePublicUrlUseCase: GetFilePublicUrlUseCase,
  ) {}

  async execute({
    file,
    folder,
    userId,
  }: UploadFileUseCaseParams): Promise<UploadFileUseCaseResponse> {
    if (!file) {
      this.logger.error('No file provided');
      throw new BadRequestException('No file provided');
    }

    const bucketName =
      this.configService.getOrThrow<string>('aws.s3BucketName');

    const fileExtension = file.originalname.split('.').pop();
    const fileName = `${randomUUID()}.${fileExtension}`;
    const key = userId
      ? `${folder}/${userId}/${fileName}`
      : `${folder}/${fileName}`;
    console.log({
      Bucket: bucketName,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype,
      ContentLength: file.size,
    });

    const command = new PutObjectCommand({
      Bucket: bucketName,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype,
      ContentLength: file.size,
    });

    await this.s3Client.send(command);

    const url = this.getFilePublicUrlUseCase.execute({ key });

    return {
      key,
      url,
      size: file.size,
      mimeType: file.mimetype,
    };
  }
}
