import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';

// Models
import DocumentContent from '../../../../database/models/document-content.model';
import OcrUsageRecord from '../../../../database/models/ocr-usage-record.model';
import StorageFile from '../../../../database/models/storage-file.model';
import Subscription from '../../../../database/models/subscription.model';

// Services
import { TesseractOcrService } from './services/tesseract-ocr.service';

// Use Cases
import { ProcessDocumentOcrUseCase } from './useCases/process-document-ocr.useCase';
import { TrackOcrUsageUseCase } from './useCases/track-ocr-usage.useCase';
import { CheckProductActiveUseCase } from './useCases/check-product-active.useCase';

// External Modules
import { StorageModule } from '../../../storage/storage.module';
import { StripeModule } from '../stripe/stripe.module';

@Module({
  imports: [
    SequelizeModule.forFeature([
      DocumentContent,
      OcrUsageRecord,
      StorageFile,
      Subscription,
    ]),
    StorageModule,
    StripeModule,
  ],
  providers: [
    // Services
    TesseractOcrService,

    // Use Cases
    ProcessDocumentOcrUseCase,
    TrackOcrUsageUseCase,
    CheckProductActiveUseCase,
  ],
  exports: [
    ProcessDocumentOcrUseCase,
    TrackOcrUsageUseCase,
    CheckProductActiveUseCase,
  ],
})
export class DocumentIntelligenceModule {}
