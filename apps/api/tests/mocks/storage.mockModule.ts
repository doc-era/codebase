import { createMock } from '@golevelup/ts-jest';
import { Global, Module, Injectable, BadRequestException } from '@nestjs/common';
import { S3Client } from '@aws-sdk/client-s3';
import { SequelizeModule } from '@nestjs/sequelize';
import { MulterModule } from '@nestjs/platform-express';
import * as multer from 'multer';
import {
  UploadFileUseCase,
  UploadFileUseCaseParams,
  UploadFileUseCaseResponse,
} from '../../src/modules/storage/useCases/uploadFile.useCase';
import { SaveFileRecordUseCase } from '../../src/modules/storage/useCases/saveFileRecord.useCase';
import { DeleteFileUseCase } from '../../src/modules/storage/useCases/deleteFile.useCase';
import { ExtractKeyFromUrlUseCase } from '../../src/modules/storage/useCases/extractKeyFromUrl.useCase';
import { GetFileFolderUseCase } from '../../src/modules/storage/useCases/getFileFolder.useCase';
import { GetSignedUrlUseCase } from '../../src/modules/storage/useCases/getSignedUrl.useCase';
import { CalculateStorageUseCase } from '../../src/modules/storage/useCases/calculate-storage.useCase';
import { ReportAllStorageUseCase } from '../../src/modules/storage/useCases/report-all-storage.useCase';
import { GetFileUseCase } from '../../src/modules/storage/useCases/getFile.useCase';
import { ReportStorageJob } from '../../src/modules/storage/jobs/report-storage.job';
import { StorageFile } from '../../src/database/models/storage-file.model';
import Organization from '../../src/database/models/organization.model';
import Subscription from '../../src/database/models/subscription.model';
import { IUseCase } from '../../src/shared/useCases/use_case.interface';
import { randomUUID } from 'crypto';
import { ReportStorageToStripeUseCase } from '../../src/modules/organizations/modules/stripe/useCases/report-storage-to-stripe.useCase';

// Mock UploadFileUseCase that skips S3 upload but still saves file record
@Injectable()
class MockUploadFileUseCase
  implements IUseCase<UploadFileUseCaseParams, UploadFileUseCaseResponse>
{
  constructor(private saveFileRecordUseCase: SaveFileRecordUseCase) {}

  async execute({
    file,
    folder,
    userId,
    organizationId,
    transaction,
  }: UploadFileUseCaseParams): Promise<UploadFileUseCaseResponse> {
    if (!file) {
      throw new BadRequestException('No file provided');
    }

    // Skip S3 upload, but still save file record to database
    const fileExtension = file.originalname.split('.').pop();
    const fileName = `${randomUUID()}.${fileExtension}`;
    const key = userId
      ? `${folder}/${userId}/${fileName}`
      : `${folder}/${fileName}`;

    // Save file record to database (this is what we want to keep)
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

// Mock ReportStorageToStripeUseCase
@Injectable()
class MockReportStorageToStripeUseCase {
  async execute() {
    // Mock implementation - no-op for tests
    return Promise.resolve({
      organizationId: '',
      storageBytes: 0,
      meterEventId: '',
      reportedAt: new Date(),
    });
  }
}

// Mock ReportAllStorageUseCase
@Injectable()
class MockReportAllStorageUseCase {
  async execute() {
    // Mock implementation - no-op for tests
    return Promise.resolve({
      totalProcessed: 0,
      successCount: 0,
      errorCount: 0,
      errors: [],
    });
  }
}

// Mock ReportStorageJob
@Injectable()
class MockReportStorageJob {
  async handleDailyStorageReport() {
    // Mock implementation - no-op for tests
  }
}

@Global()
@Module({
  imports: [
    SequelizeModule.forFeature([StorageFile, Organization, Subscription]),
    MulterModule.register({
      storage: multer.memoryStorage(),
    }),
  ],
  providers: [
    {
      provide: 'S3_CLIENT',
      useValue: createMock<S3Client>(),
    },
    {
      provide: 'S3_PRESIGN_CLIENT',
      useValue: createMock<S3Client>(),
    },
    {
      provide: UploadFileUseCase,
      useClass: MockUploadFileUseCase,
    },
    {
      provide: ReportStorageToStripeUseCase,
      useClass: MockReportStorageToStripeUseCase,
    },
    {
      provide: ReportAllStorageUseCase,
      useClass: MockReportAllStorageUseCase,
    },
    {
      provide: ReportStorageJob,
      useClass: MockReportStorageJob,
    },
    SaveFileRecordUseCase,
    DeleteFileUseCase,
    ExtractKeyFromUrlUseCase,
    GetFileFolderUseCase,
    GetSignedUrlUseCase,
    CalculateStorageUseCase,
    GetFileUseCase,
  ],
  exports: [
    'S3_CLIENT',
    'S3_PRESIGN_CLIENT',
    UploadFileUseCase,
    SaveFileRecordUseCase,
    DeleteFileUseCase,
    ExtractKeyFromUrlUseCase,
    GetFileFolderUseCase,
    GetSignedUrlUseCase,
    CalculateStorageUseCase,
    ReportAllStorageUseCase,
    GetFileUseCase,
    ReportStorageJob,
  ],
})
export class MockStorageModule {}

