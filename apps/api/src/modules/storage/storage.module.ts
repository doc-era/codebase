import { Module, forwardRef } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client } from '@aws-sdk/client-s3';
import { SequelizeModule } from '@nestjs/sequelize';
import { MulterModule } from '@nestjs/platform-express';
import * as multer from 'multer';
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
import { FileAccessService } from './services/file-access.service';
import { StorageQuotaService } from './services/storage-quota.service';
import Document from '../../database/models/document.model';
import DocumentFolder from '../../database/models/document-folder.model';
import DocumentVersion from '../../database/models/document-version.model';
import OrganizationMember from '../../database/models/organization-member.model';
import OrganizationMemberSignatureImage from '../../database/models/organization-member-signature-image.model';
import SignatureImage from '../../database/models/signature-image.model';
import SignatureRequest from '../../database/models/signature-request.model';
import SignatureRequestDecryptedFile from '../../database/models/signature-request-decrypted-file.model';
import SignatureRequestSigner from '../../database/models/signature-request-signer.model';
import SignedDocumentVersion from '../../database/models/signed-document-version.model';

const LOCAL_S3_ENDPOINT = 'http://127.0.0.1:9000';

function createS3Client(
  configService: ConfigService,
  endpoint?: string,
): S3Client {
  const env = configService.get<string>('NODE_ENV');
  if (env === 'development' || env === 'test') {
    return new S3Client({
      region: 'us-east-1',
      endpoint: endpoint ?? LOCAL_S3_ENDPOINT,
      // MinIO serves buckets by path, not as subdomains
      forcePathStyle: true,
      credentials: {
        accessKeyId: 'admin',
        secretAccessKey: 'admin123',
      },
    });
  }
  return new S3Client({
    region: configService.get<string>('AWS_REGION') || 'us-east-1',
  });
}

@Module({
  imports: [
    SequelizeModule.forFeature([
      StorageFile,
      Organization,
      Subscription,
      // File links check what a file belongs to (FileAccessService)
      Document,
      DocumentFolder,
      DocumentVersion,
      OrganizationMember,
      OrganizationMemberSignatureImage,
      SignatureImage,
      SignatureRequest,
      SignatureRequestDecryptedFile,
      SignatureRequestSigner,
      SignedDocumentVersion,
    ]),
    MulterModule.register({
      storage: multer.memoryStorage(),
    }),
    forwardRef(() => StripeModule),
  ],
  controllers: [
    UploadFileController,
    GetSignedUrlController,
    GetStorageUsageController,
  ],
  providers: [
    {
      // Used for server-side S3 operations (upload, download, delete)
      provide: 'S3_CLIENT',
      useFactory: (configService: ConfigService) =>
        createS3Client(configService, configService.get<string>('S3_ENDPOINT')),
      inject: [ConfigService],
    },
    {
      // Used only to sign URLs that the browser opens. The signature covers the
      // host, so locally it must use the host reachable from the browser
      // (localhost:9000), not the docker service name the API connects to.
      provide: 'S3_PRESIGN_CLIENT',
      useFactory: (configService: ConfigService) =>
        createS3Client(
          configService,
          configService.get<string>('S3_PUBLIC_ENDPOINT') ??
            configService.get<string>('S3_ENDPOINT'),
        ),
      inject: [ConfigService],
    },
    DeleteFileUseCase,
    UploadFileUseCase,
    SaveFileRecordUseCase,
    ExtractKeyFromUrlUseCase,
    GetFileFolderUseCase,
    GetSignedUrlUseCase,
    FileAccessService,
    StorageQuotaService,
    CalculateStorageUseCase,
    ReportAllStorageUseCase,
    ReportStorageJob,
    GetFileUseCase,
  ],
  exports: [
    'S3_CLIENT',
    'S3_PRESIGN_CLIENT',
    DeleteFileUseCase,
    UploadFileUseCase,
    SaveFileRecordUseCase,
    ExtractKeyFromUrlUseCase,
    GetFileFolderUseCase,
    GetSignedUrlUseCase,
    CalculateStorageUseCase,
    ReportAllStorageUseCase,
    GetFileUseCase,
    ReportStorageJob,
    StorageQuotaService,
  ],
})
export class StorageModule {}
