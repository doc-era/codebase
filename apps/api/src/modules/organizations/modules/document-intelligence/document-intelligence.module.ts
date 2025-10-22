import { Module, forwardRef } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';

// Models
import DocumentContent from '../../../../database/models/document-content.model';
import OcrUsageRecord from '../../../../database/models/ocr-usage-record.model';
import StorageFile from '../../../../database/models/storage-file.model';
import Subscription from '../../../../database/models/subscription.model';
import SuggestedDocumentDate from '../../../../database/models/suggested-document-date.model';
import DocumentVersion from '../../../../database/models/document-version.model';

// Services
import { TesseractOcrService } from './services/tesseract-ocr.service';

// Use Cases
import { ProcessDocumentOcrUseCase } from './useCases/process-document-ocr.useCase';
import { TrackOcrUsageUseCase } from './useCases/track-ocr-usage.useCase';
import { CheckProductActiveUseCase } from './useCases/check-product-active.useCase';
import { ParseTextDatesUseCase } from './useCases/parse-text-dates.useCase';
import { ExtractDocumentDatesUseCase } from './useCases/extract-document-dates.useCase';

// External Modules
import { StorageModule } from '../../../storage/storage.module';
import { StripeModule } from '../stripe/stripe.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { TasksModule } from '../../../tasks/tasks.module';

@Module({
  imports: [
    SequelizeModule.forFeature([
      DocumentContent,
      OcrUsageRecord,
      StorageFile,
      Subscription,
      SuggestedDocumentDate,
      DocumentVersion,
    ]),
    StorageModule,
    StripeModule,
    NotificationsModule,
    forwardRef(() => TasksModule),
  ],
  providers: [
    // Services
    TesseractOcrService,

    // Use Cases
    ProcessDocumentOcrUseCase,
    TrackOcrUsageUseCase,
    CheckProductActiveUseCase,
    ParseTextDatesUseCase,
    ExtractDocumentDatesUseCase,
  ],
  exports: [
    ProcessDocumentOcrUseCase,
    TrackOcrUsageUseCase,
    CheckProductActiveUseCase,
    ParseTextDatesUseCase,
    ExtractDocumentDatesUseCase,
  ],
})
export class DocumentIntelligenceModule {}
