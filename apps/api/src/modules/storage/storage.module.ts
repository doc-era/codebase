import { Module, forwardRef } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client } from '@aws-sdk/client-s3';
import { SequelizeModule } from '@nestjs/sequelize';
import { MulterModule } from '@nestjs/platform-express';
import { ScheduleModule } from '@nestjs/schedule';
import * as multer from 'multer';
import { GetFilePublicUrlUseCase } from './useCases/getFilePublicUrl.useCase';
import { UploadFileUseCase } from './useCases/uploadFile.useCase';
import { SaveFileRecordUseCase } from './useCases/saveFileRecord.useCase';
import { DeleteFileUseCase } from './useCases/deleteFile.useCase';
import { ExtractKeyFromUrlUseCase } from './useCases/extractKeyFromUrl.useCase';
import { GetFileFolderUseCase } from './useCases/getFileFolder.useCase';
import { GetSignedUrlUseCase } from './useCases/getSignedUrl.useCase';
import { CalculateStorageUseCase } from './useCases/calculate-storage.useCase';
import { ReportAllStorageUseCase } from './useCases/report-all-storage.useCase';
import { UploadFileController } from './controllers/upload-file.controller';
import { GetSignedUrlController } from './controllers/get-signed-url.controller';
import { GetStorageUsageController } from './controllers/get-storage-usage.controller';
import { ReportStorageJob } from './jobs/report-storage.job';
import { StorageFile } from '../../database/models/storage-file.model';
import Organization from '../../database/models/organization.model';
import Subscription from '../../database/models/subscription.model';
import { StripeModule } from '../organizations/modules/stripe/stripe.module';
import { GetFileUseCase } from './useCases/getFile.useCase';

@Module({
  imports: [
    SequelizeModule.forFeature([StorageFile, Organization, Subscription]),
    MulterModule.register({
      storage: multer.memoryStorage(),
    }),
    ScheduleModule.forRoot(),
    forwardRef(() => StripeModule),
  ],
  controllers: [
    UploadFileController,
    GetSignedUrlController,
    GetStorageUsageController,
  ],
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
    CalculateStorageUseCase,
    ReportAllStorageUseCase,
    ReportStorageJob,
    GetFileUseCase,
  ],
  exports: [
    GetFilePublicUrlUseCase,
    DeleteFileUseCase,
    UploadFileUseCase,
    SaveFileRecordUseCase,
    ExtractKeyFromUrlUseCase,
    GetFileFolderUseCase,
    GetSignedUrlUseCase,
    CalculateStorageUseCase,
    ReportAllStorageUseCase,
    GetFileUseCase,
  ],
})
export class StorageModule {}
