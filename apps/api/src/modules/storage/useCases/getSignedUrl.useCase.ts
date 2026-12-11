import { Injectable, HttpStatus, Inject } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { ConfigService } from '@nestjs/config';
import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import StorageFile from '../../../database/models/storage-file.model';
import { IUseCase } from '../../../shared/useCases/use_case.interface';

type Params = {
  storageFileId: string;
  /** Content-Disposition type of the response. Defaults to inline. */
  disposition?: 'inline' | 'attachment';
};

type Response = {
  url: string;
  expiresIn: number;
};

@Injectable()
export class GetSignedUrlUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(StorageFile)
    private readonly storageFileModel: typeof StorageFile,
    @Inject('S3_PRESIGN_CLIENT')
    private readonly s3Client: S3Client,
    private readonly configService: ConfigService,
  ) {}

  async execute({
    storageFileId,
    disposition = 'inline',
  }: Params): Promise<Response> {
    // Find storage file
    const storageFile = await this.storageFileModel.findByPk(storageFileId);

    if (!storageFile) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.documents.fileNotFound',
      );
    }

    // Get bucket name
    const bucketName =
      this.configService.getOrThrow<string>('AWS_S3_BUCKET_NAME');

    // Create GetObject command
    const command = new GetObjectCommand({
      Bucket: bucketName,
      Key: storageFile.key,
      ResponseContentDisposition: `${disposition}; filename="${encodeURIComponent(
        storageFile.originalFilename || 'download',
      )}"`,
    });

    // Generate signed URL (expires in 15 minutes)
    const expiresIn = 900; // 15 minutes in seconds
    const url = await getSignedUrl(this.s3Client, command, { expiresIn });

    return {
      url,
      expiresIn,
    };
  }
}
