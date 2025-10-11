import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import { StorageFile } from '../../../database/models/storage-file.model';
import { UploadFileUseCase } from './uploadFile.useCase';
import { GetFilePublicUrlUseCase } from './getFilePublicUrl.useCase';
import { randomUUID } from 'crypto';
import axios from 'axios';

export type DownloadAndUploadImageUseCaseParams = {
  imageUrl: string;
  folder: string;
  userId?: string;
  originalFilename?: string;
  transaction?: Transaction;
};

export type DownloadAndUploadImageUseCaseResponse = {
  id: string;
  key: string;
  url: string;
  size: number;
  mimeType: string;
  originalFilename?: string;
};

@Injectable()
export class DownloadAndUploadImageUseCase
  implements
    IUseCase<
      DownloadAndUploadImageUseCaseParams,
      DownloadAndUploadImageUseCaseResponse
    >
{
  private readonly logger = new Logger(DownloadAndUploadImageUseCase.name);

  constructor(
    @InjectModel(StorageFile)
    private readonly storageFileModel: typeof StorageFile,
    private readonly uploadFileUseCase: UploadFileUseCase,
    private readonly getFilePublicUrlUseCase: GetFilePublicUrlUseCase,
    private readonly sequelize: Sequelize,
  ) {}

  async execute({
    imageUrl,
    folder,
    userId,
    originalFilename,
    transaction,
  }: DownloadAndUploadImageUseCaseParams): Promise<DownloadAndUploadImageUseCaseResponse> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute({
          imageUrl,
          folder,
          userId,
          originalFilename,
          transaction,
        });
      });
    }

    try {
      this.logger.log(`Downloading image from: ${imageUrl}`);

      // Download image from URL
      const response = await axios.get(imageUrl, {
        responseType: 'arraybuffer',
        timeout: 30000,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          Accept: 'image/*',
        },
      });

      if (!response.data || response.data.length === 0) {
        throw new BadRequestException('Downloaded image is empty');
      }

      const buffer = Buffer.from(response.data);
      const contentType = response.headers['content-type'] || 'image/jpeg';
      const contentLength = response.headers['content-length'] || buffer.length;

      this.logger.log(
        `Downloaded image: ${contentLength} bytes, type: ${contentType}`,
      );

      // Generate unique filename
      const fileExtension =
        this.getFileExtensionFromContentType(contentType) || 'jpg';
      const fileName = `${randomUUID()}.${fileExtension}`;
      const key = userId
        ? `${folder}/${userId}/${fileName}`
        : `${folder}/${fileName}`;

      // Upload to S3 using the existing UploadFileUseCase
      const uploadResult = await this.uploadFileUseCase.execute({
        file: {
          buffer,
          originalname: originalFilename || fileName,
          mimetype: contentType,
          size: parseInt(contentLength.toString()),
        } as Express.Multer.File,
        folder,
        userId,
      });

      // Create StorageFile record in database
      const storageFile = await this.storageFileModel.create(
        {
          key: uploadResult.key,
          url: uploadResult.url,
          originalFilename: originalFilename || fileName,
          mimeType: contentType,
          size: parseInt(contentLength.toString()),
          folder,
          uploadedBy: userId,
        },
        { transaction },
      );

      this.logger.log(
        `Successfully uploaded and stored image: ${storageFile.id}`,
      );

      return {
        id: storageFile.id,
        key: storageFile.key,
        url: storageFile.url,
        size: storageFile.size,
        mimeType: storageFile.mimeType,
        originalFilename: storageFile.originalFilename,
      };
    } catch (error) {
      this.logger.error(
        `Failed to download and upload image from ${imageUrl}:`,
        error.message,
      );

      if (error instanceof BadRequestException) {
        throw error;
      }

      throw new BadRequestException(
        `Failed to download image: ${error.message}`,
      );
    }
  }

  private getFileExtensionFromContentType(contentType: string): string | null {
    const mimeToExt: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/png': 'png',
      'image/gif': 'gif',
      'image/webp': 'webp',
      'image/svg+xml': 'svg',
      'image/bmp': 'bmp',
      'image/tiff': 'tiff',
    };

    return mimeToExt[contentType.toLowerCase()] || null;
  }
}
