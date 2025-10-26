import { Inject, Injectable, Logger } from '@nestjs/common';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { S3Client, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { ConfigService } from '@nestjs/config';

export type DeleteFileUseCaseParams = {
  key: string;
};

export type DeleteFileUseCaseResponse = void;

@Injectable()
export class DeleteFileUseCase
  implements IUseCase<DeleteFileUseCaseParams, DeleteFileUseCaseResponse>
{
  private readonly logger = new Logger(DeleteFileUseCase.name);

  constructor(
    @Inject('S3_CLIENT') private s3Client: S3Client,
    private configService: ConfigService,
  ) {}

  async execute({
    key,
  }: DeleteFileUseCaseParams): Promise<DeleteFileUseCaseResponse> {
    this.logger.debug(`Deleting file with key ${key}`);

    const bucketName =
      this.configService.getOrThrow<string>('AWS_S3_BUCKET_NAME');

    const command = new DeleteObjectCommand({
      Bucket: bucketName,
      Key: key,
    });

    await this.s3Client.send(command);
  }
}
