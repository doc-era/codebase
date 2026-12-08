import { Module, forwardRef } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';

// Models
import DocumentContent from '../../../../database/models/document-content.model';
import OcrUsageRecord from '../../../../database/models/ocr-usage-record.model';
import StorageFile from '../../../../database/models/storage-file.model';
import Subscription from '../../../../database/models/subscription.model';
import OrganizationMember from '../../../../database/models/organization-member.model';
import SuggestedDocumentDate from '../../../../database/models/suggested-document-date.model';
import DocumentVersion from '../../../../database/models/document-version.model';

// Services
import { TesseractOcrService } from './services/tesseract-ocr.service';

// Use Cases
import { ProcessDocumentOcrUseCase } from './useCases/process-document-ocr.useCase';
import { TrackOcrUsageUseCase } from './useCases/track-ocr-usage.useCase';
import { ParseTextDatesUseCase } from './useCases/parse-text-dates.useCase';
import { ExtractDocumentDatesUseCase } from './useCases/extract-document-dates.useCase';
import { CalculateOcrUsageUseCase } from './useCases/calculate-ocr-usage.useCase';

// Controllers
import { GetOcrUsageController } from './controllers/get-ocr-usage.controller';

// External Modules
import { StorageModule } from '../../../storage/storage.module';
import { StripeModule } from '../stripe/stripe.module';
import { ExtractDocumentContentListener } from './events/extractDocumentContent.listener';
import { OrganizationProductsModule } from '../products/products.module';
import { DocumentContentExtractedPublisher } from './events/documentContentExtracted.publisher';
import { ExtractRelevantDatesListener } from './events/extractRelevantDates.lisneter';
import { DocumentSuggestedDateCreatedPublisher } from './events/documentSuggestedDateCreated.publisher';
import Organization from '../../../../database/models/organization.model';

@Module({
  imports: [
    SequelizeModule.forFeature([
      DocumentContent,
      OcrUsageRecord,
      StorageFile,
      Subscription,
      SuggestedDocumentDate,
      DocumentVersion,
      Organization,
      OrganizationMember,
    ]),
    StorageModule,
    StripeModule,
    forwardRef(() => OrganizationProductsModule),
  ],
  controllers: [GetOcrUsageController],
  providers: [
    // Services
    TesseractOcrService,

    // Use Cases
    ProcessDocumentOcrUseCase,
    TrackOcrUsageUseCase,
    ParseTextDatesUseCase,
    ExtractDocumentDatesUseCase,
    CalculateOcrUsageUseCase,
    DocumentContentExtractedPublisher,
    DocumentSuggestedDateCreatedPublisher,
    ExtractDocumentContentListener,
    ExtractRelevantDatesListener,
  ],
  exports: [
    ProcessDocumentOcrUseCase,
    TrackOcrUsageUseCase,
    ParseTextDatesUseCase,
    ExtractDocumentDatesUseCase,
    CalculateOcrUsageUseCase,
  ],
})
export class DocumentIntelligenceModule {}
