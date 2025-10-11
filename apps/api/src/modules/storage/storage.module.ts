import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client } from '@aws-sdk/client-s3';
import { SequelizeModule } from '@nestjs/sequelize';
import { GetFilePublicUrlUseCase } from './useCases/getFilePublicUrl.useCase';
import { UploadFileUseCase } from './useCases/uploadFile.useCase';
import { DeleteFileUseCase } from './useCases/deleteFile.useCase';
import { ExtractKeyFromUrlUseCase } from './useCases/extractKeyFromUrl.useCase';
import { GetFileFolderUseCase } from './useCases/getFileFolder.useCase';
import { DownloadAndUploadImageUseCase } from './useCases/downloadAndUploadImage.useCase';
import { StorageFile } from '../../database/models/storage-file.model';

@Module({
  imports: [SequelizeModule.forFeature([StorageFile])],
  providers: [
    {
      provide: 'S3_CLIENT',
      useFactory: (configService: ConfigService) => {
        if (
          configService.get<string>('env') === 'development' ||
          configService.get<string>('env') === 'test'
        ) {
          return new S3Client({
            region: 'us-east-1',
            endpoint: 'http://127.0.0.1:9000',
            credentials: {
              accessKeyId: 'admin',
              secretAccessKey: 'admin123',
            },
          });
        }
        return new S3Client({
          region: configService.get<string>('aws.region') || 'us-east-1',
        });
      },
      inject: [ConfigService],
    },
    GetFilePublicUrlUseCase,
    DeleteFileUseCase,
    UploadFileUseCase,
    ExtractKeyFromUrlUseCase,
    GetFileFolderUseCase,
    DownloadAndUploadImageUseCase,
  ],
  exports: [
    GetFilePublicUrlUseCase,
    DeleteFileUseCase,
    UploadFileUseCase,
    ExtractKeyFromUrlUseCase,
    GetFileFolderUseCase,
    DownloadAndUploadImageUseCase,
  ],
})
export class StorageModule {}
