import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client } from '@aws-sdk/client-s3';
import { SequelizeModule } from '@nestjs/sequelize';
import { MulterModule } from '@nestjs/platform-express';
import * as multer from 'multer';
import { GetFilePublicUrlUseCase } from './useCases/getFilePublicUrl.useCase';
import { UploadFileUseCase } from './useCases/uploadFile.useCase';
import { SaveFileRecordUseCase } from './useCases/saveFileRecord.useCase';
import { DeleteFileUseCase } from './useCases/deleteFile.useCase';
import { ExtractKeyFromUrlUseCase } from './useCases/extractKeyFromUrl.useCase';
import { GetFileFolderUseCase } from './useCases/getFileFolder.useCase';
import { GetSignedUrlUseCase } from './useCases/getSignedUrl.useCase';
import { UploadFileController } from './controllers/upload-file.controller';
import { GetSignedUrlController } from './controllers/get-signed-url.controller';
import { StorageFile } from '../../database/models/storage-file.model';

@Module({
  imports: [
    SequelizeModule.forFeature([StorageFile]),
    MulterModule.register({
      storage: multer.memoryStorage(),
    }),
  ],
  controllers: [UploadFileController, GetSignedUrlController],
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
    SaveFileRecordUseCase,
    ExtractKeyFromUrlUseCase,
    GetFileFolderUseCase,
    GetSignedUrlUseCase,
  ],
  exports: [
    GetFilePublicUrlUseCase,
    DeleteFileUseCase,
    UploadFileUseCase,
    SaveFileRecordUseCase,
    ExtractKeyFromUrlUseCase,
    GetFileFolderUseCase,
    GetSignedUrlUseCase,
  ],
})
export class StorageModule {}
