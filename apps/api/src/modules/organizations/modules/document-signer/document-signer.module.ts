import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';

// Shared
import { SharedModule } from '../../../../shared/shared.module';
import { StorageModule } from '../../../storage/storage.module';
import { CertificatesModule } from '../../../users/modules/certificates/certificates.module';

// Models
import { SignatureRequest } from '../../../../database/models/signature-request.model';
import { SignatureRequestSigner } from '../../../../database/models/signature-request-signer.model';
import { Signature } from '../../../../database/models/signature.model';
import { SignedDocumentVersion } from '../../../../database/models/signed-document-version.model';
import Document from '../../../../database/models/document.model';
import DocumentVersion from '../../../../database/models/document-version.model';
import User from '../../../../database/models/user.model';
import OrganizationMember from '../../../../database/models/organization-member.model';
import StorageFile from '../../../../database/models/storage-file.model';

// Controllers
import { CreateSignatureRequestController } from './controllers/create-signature-request.controller';
import { ListSignatureRequestsController } from './controllers/list-signature-requests.controller';
import { GetSignatureRequestController } from './controllers/get-signature-request.controller';
import { CancelSignatureRequestController } from './controllers/cancel-signature-request.controller';
import { SignDocumentController } from './controllers/sign-document.controller';
import { DeclineSignatureController } from './controllers/decline-signature.controller';
import { ListSignedVersionsController } from './controllers/list-signed-versions.controller';

// Use Cases
import { CreateSignatureRequestUseCase } from './useCases/create-signature-request.useCase';
import { ListSignatureRequestsUseCase } from './useCases/list-signature-requests.useCase';
import { GetSignatureRequestUseCase } from './useCases/get-signature-request.useCase';
import { CancelSignatureRequestUseCase } from './useCases/cancel-signature-request.useCase';
import { AuthenticateAndSignUseCase } from './useCases/authenticate-and-sign.useCase';
import { DeclineSignatureUseCase } from './useCases/decline-signature.useCase';
import { ListSignedVersionsUseCase } from './useCases/list-signed-versions.useCase';
import { GenerateSignedDocumentUseCase } from './useCases/generate-signed-document.useCase';

// Services
import { EmailPasswordSignatureProvider } from './services/email-password-signature-provider.service';
import { PdfSignatureRendererService } from './services/pdf-signature-renderer.service';
import { PdfDigitalSignatureService } from './services/pdf-digital-signature.service';

// Events
import { SignatureRequestCreatedPublisher } from './events/signatureRequestCreated.publisher';
import { DocumentSignedPublisher } from './events/documentSigned.publisher';
import { SignatureRequestCompletedPublisher } from './events/signatureRequestCompleted.publisher';
import { SignatureRequestCompletedConsumer } from './events/signatureRequestCompleted.consumer';

@Module({
  imports: [
    SequelizeModule.forFeature([
      SignatureRequest,
      SignatureRequestSigner,
      Signature,
      SignedDocumentVersion,
      Document,
      DocumentVersion,
      User,
      OrganizationMember,
      StorageFile,
    ]),
    SharedModule,
    StorageModule,
    CertificatesModule,
  ],
  controllers: [
    CreateSignatureRequestController,
    ListSignatureRequestsController,
    GetSignatureRequestController,
    CancelSignatureRequestController,
    SignDocumentController,
    DeclineSignatureController,
    ListSignedVersionsController,
  ],
  providers: [
    // Use Cases
    CreateSignatureRequestUseCase,
    ListSignatureRequestsUseCase,
    GetSignatureRequestUseCase,
    CancelSignatureRequestUseCase,
    AuthenticateAndSignUseCase,
    DeclineSignatureUseCase,
    ListSignedVersionsUseCase,
    GenerateSignedDocumentUseCase,

    // Services
    EmailPasswordSignatureProvider,
    PdfSignatureRendererService,
    PdfDigitalSignatureService,

    // Events
    SignatureRequestCreatedPublisher,
    DocumentSignedPublisher,
    SignatureRequestCompletedPublisher,
    SignatureRequestCompletedConsumer,
  ],
  exports: [
    CreateSignatureRequestUseCase,
    ListSignatureRequestsUseCase,
    GetSignatureRequestUseCase,
    CancelSignatureRequestUseCase,
    AuthenticateAndSignUseCase,
    DeclineSignatureUseCase,
  ],
})
export class DocumentSignerModule {}
