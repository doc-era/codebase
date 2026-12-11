import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { HttpModule } from '@nestjs/axios';

// Shared
import { SharedModule } from '../../../../shared/shared.module';
import { StorageModule } from '../../../storage/storage.module';
import { CertificatesModule } from '../../../users/modules/certificates/certificates.module';
import { EmailModule } from '../../../email/email.module';

// Models
import { SignatureRequest } from '../../../../database/models/signature-request.model';
import { SignatureRequestSigner } from '../../../../database/models/signature-request-signer.model';
import { SignatureRequestDecryptedFile } from '../../../../database/models/signature-request-decrypted-file.model';
import { Signature } from '../../../../database/models/signature.model';
import { SignedDocumentVersion } from '../../../../database/models/signed-document-version.model';
import { SignatureAccessCode } from '../../../../database/models/signature-access-code.model';
import { SignatureBatch } from '../../../../database/models/signature-batch.model';
import Document from '../../../../database/models/document.model';
import DocumentVersion from '../../../../database/models/document-version.model';
import User from '../../../../database/models/user.model';
import Organization from '../../../../database/models/organization.model';
import OrganizationMember from '../../../../database/models/organization-member.model';
import Customer from '../../../../database/models/customer.model';
import StorageFile from '../../../../database/models/storage-file.model';
import BiometricVerification from '../../../../database/models/biometric-verification.model';
import SignatureImage from '../../../../database/models/signature-image.model';
import OrganizationMemberSignatureImage from '../../../../database/models/organization-member-signature-image.model';

// Controllers
import { CreateSignatureRequestController } from './controllers/create-signature-request.controller';
import { ListSignatureRequestsController } from './controllers/list-signature-requests.controller';
import { GetSignatureRequestController } from './controllers/get-signature-request.controller';
import { CancelSignatureRequestController } from './controllers/cancel-signature-request.controller';
import { SignDocumentController } from './controllers/sign-document.controller';
import { DeclineSignatureController } from './controllers/decline-signature.controller';
import { ListSignedVersionsController } from './controllers/list-signed-versions.controller';
import { CreateSignatureBatchController } from './controllers/create-signature-batch.controller';
import { GetSignatureBatchController } from './controllers/get-signature-batch.controller';
import { ListSignatureBatchesController } from './controllers/list-signature-batches.controller';
// Public Controllers
import { GetSignatureInfoController } from './controllers/get-signature-info.controller';
import { UpdateSignerLanguageController } from './controllers/update-signer-language.controller';
import { RequestSigningCodeController } from './controllers/request-signing-code.controller';
import { VerifySigningCodeController } from './controllers/verify-signing-code.controller';
import { ExecuteSignatureController } from './controllers/execute-signature.controller';
import { GetDownloadInfoController } from './controllers/get-download-info.controller';
import { RequestDownloadCodeController } from './controllers/request-download-code.controller';
import { VerifyDownloadCodeController } from './controllers/verify-download-code.controller';
import { DownloadDocumentFileController } from './controllers/download-document-file.controller';
import { ValidateDocumentByHashController } from './controllers/validate-document-by-hash.controller';
import { ValidateDocumentByFileController } from './controllers/validate-document-by-file.controller';
import { UpdateSignerBiometricVerificationController } from './controllers/update-signer-biometric-verification.controller';
import { GetSignerStatusController } from './controllers/get-signer-status.controller';
import { CreateSignatureImageController } from './controllers/create-signature-image.controller';
import { ListMemberSignatureImagesController } from './controllers/list-member-signature-images.controller';
import { GetMemberSignatureImageController } from './controllers/get-member-signature-image.controller';
import { SetActiveSignatureImageController } from './controllers/set-active-signature-image.controller';
import { DeleteSignatureImageController } from './controllers/delete-signature-image.controller';
import { CreateExternalSignatureImageController } from './controllers/create-external-signature-image.controller';

// Use Cases
import { CreateSignatureRequestUseCase } from './useCases/create-signature-request.useCase';
import { ListSignatureRequestsUseCase } from './useCases/list-signature-requests.useCase';
import { GetSignatureRequestUseCase } from './useCases/get-signature-request.useCase';
import { CancelSignatureRequestUseCase } from './useCases/cancel-signature-request.useCase';
import { AuthenticateAndSignUseCase } from './useCases/authenticate-and-sign.useCase';
import { DeclineSignatureUseCase } from './useCases/decline-signature.useCase';
import { DeclineSignatureByTokenUseCase } from './useCases/decline-signature-by-token.useCase';
import { ListSignedVersionsUseCase } from './useCases/list-signed-versions.useCase';
import { GenerateSignedDocumentUseCase } from './useCases/generate-signed-document.useCase';
import { DecryptProtectedPdfUseCase } from './useCases/decrypt-protected-pdf.useCase';
import { CreateSignatureBatchUseCase } from './useCases/create-signature-batch.useCase';
import { GetSignatureBatchUseCase } from './useCases/get-signature-batch.useCase';
import { ListSignatureBatchesUseCase } from './useCases/list-signature-batches.useCase';
// Public Use Cases
import { GetSignatureInfoByTokenUseCase } from './useCases/get-signature-info-by-token.useCase';
import { UpdateSignerLanguageByTokenUseCase } from './useCases/update-signer-language-by-token.useCase';
import { RequestSigningCodeUseCase } from './useCases/request-signing-code.useCase';
import { VerifySigningCodeUseCase } from './useCases/verify-signing-code.useCase';
import { ExecuteExternalSignatureUseCase } from './useCases/execute-external-signature.useCase';
import { GetDownloadInfoByTokenUseCase } from './useCases/get-download-info-by-token.useCase';
import { RequestDownloadCodeUseCase } from './useCases/request-download-code.useCase';
import { VerifyDownloadCodeUseCase } from './useCases/verify-download-code.useCase';
import { GenerateDownloadUrlUseCase } from './useCases/generate-download-url.useCase';
import { ValidateSignedDocumentUseCase } from './useCases/validate-signed-document.useCase';
import { UpdateSignerBiometricVerificationUseCase } from './useCases/update-signer-biometric-verification.useCase';
import { GetSignerStatusByTokenUseCase } from './useCases/get-signer-status-by-token.useCase';
import { CreateSignatureImageUseCase } from './useCases/signature-images/create-signature-image.useCase';
import { GetMemberSignatureImageUseCase } from './useCases/signature-images/get-member-signature-image.useCase';
import { ListMemberSignatureImagesUseCase } from './useCases/signature-images/list-member-signature-images.useCase';
import { SetActiveSignatureImageUseCase } from './useCases/signature-images/set-active-signature-image.useCase';
import { DeleteSignatureImageUseCase } from './useCases/signature-images/delete-signature-image.useCase';

// Services
import { EmailPasswordSignatureProvider } from './services/email-password-signature-provider.service';
import { PdfSignatureRendererService } from './services/pdf-signature-renderer.service';
import { PdfDigitalSignatureService } from './services/pdf-digital-signature.service';
import { PdfSignatureExtractorService } from './services/pdf-signature-extractor.service';
import { CrlCacheService } from './services/crl-cache.service';
import { OcspValidatorService } from './services/ocsp-validator.service';
import { CrlValidatorService } from './services/crl-validator.service';
import { CertificateRevocationCheckerService } from './services/certificate-revocation-checker.service';
import { CertificateChainExtractorService } from './services/certificate-chain-extractor.service';
import { PadesLtvService } from './services/pades-ltv.service';
import { SignatureImageGeneratorService } from './services/signature-image-generator.service';

// Events
import { SignatureRequestCreatedPublisher } from './events/signatureRequestCreated.publisher';
import { SignatureRequestCreatedConsumer } from './events/signatureRequestCreated.consumer';
import { DocumentSignedPublisher } from './events/documentSigned.publisher';
import { SignatureCoreService } from './services/signature-core.service';
import { DocumentSignedConsumer } from './events/documentSigned.consumer';
import { SignatureRequestCompletedPublisher } from './events/signatureRequestCompleted.publisher';
import { SignatureRequestCompletedConsumer } from './events/signatureRequestCompleted.consumer';
import { SignedDocumentGeneratedPublisher } from './events/signedDocumentGenerated.publisher';
import { SignedDocumentGeneratedConsumer } from './events/signedDocumentGenerated.consumer';
import { StripeModule } from '../stripe/stripe.module';

@Module({
  imports: [
    SequelizeModule.forFeature([
      SignatureRequest,
      SignatureRequestSigner,
      SignatureRequestDecryptedFile,
      Signature,
      SignedDocumentVersion,
      SignatureAccessCode,
      SignatureBatch,
      Document,
      DocumentVersion,
      User,
      Organization,
      OrganizationMember,
      Customer,
      StorageFile,
      BiometricVerification,
      SignatureImage,
      OrganizationMemberSignatureImage,
    ]),
    HttpModule,
    SharedModule,
    StorageModule,
    CertificatesModule,
    EmailModule,
    StripeModule,
  ],
  controllers: [
    CreateSignatureRequestController,
    ListSignatureRequestsController,
    GetSignatureRequestController,
    CancelSignatureRequestController,
    SignDocumentController,
    DeclineSignatureController,
    ListSignedVersionsController,
    CreateSignatureBatchController,
    GetSignatureBatchController,
    ListSignatureBatchesController,
    // Public Controllers
    GetSignatureInfoController,
    UpdateSignerLanguageController,
    RequestSigningCodeController,
    VerifySigningCodeController,
    ExecuteSignatureController,
    GetDownloadInfoController,
    RequestDownloadCodeController,
    VerifyDownloadCodeController,
    DownloadDocumentFileController,
    ValidateDocumentByHashController,
    ValidateDocumentByFileController,
    UpdateSignerBiometricVerificationController,
    GetSignerStatusController,
    CreateSignatureImageController,
    ListMemberSignatureImagesController,
    GetMemberSignatureImageController,
    SetActiveSignatureImageController,
    DeleteSignatureImageController,
    CreateExternalSignatureImageController,
  ],
  providers: [
    // Use Cases
    CreateSignatureRequestUseCase,
    ListSignatureRequestsUseCase,
    GetSignatureRequestUseCase,
    CancelSignatureRequestUseCase,
    AuthenticateAndSignUseCase,
    DeclineSignatureUseCase,
    DeclineSignatureByTokenUseCase,
    ListSignedVersionsUseCase,
    GenerateSignedDocumentUseCase,
    DecryptProtectedPdfUseCase,
    CreateSignatureBatchUseCase,
    GetSignatureBatchUseCase,
    ListSignatureBatchesUseCase,
    // Public Use Cases
    GetSignatureInfoByTokenUseCase,
    UpdateSignerLanguageByTokenUseCase,
    RequestSigningCodeUseCase,
    VerifySigningCodeUseCase,
    ExecuteExternalSignatureUseCase,
    GetDownloadInfoByTokenUseCase,
    RequestDownloadCodeUseCase,
    VerifyDownloadCodeUseCase,
    GenerateDownloadUrlUseCase,
    ValidateSignedDocumentUseCase,
    UpdateSignerBiometricVerificationUseCase,
    GetSignerStatusByTokenUseCase,
    CreateSignatureImageUseCase,
    GetMemberSignatureImageUseCase,
    ListMemberSignatureImagesUseCase,
    SetActiveSignatureImageUseCase,
    DeleteSignatureImageUseCase,

    // Services
    EmailPasswordSignatureProvider,
    PdfSignatureRendererService,
    PdfDigitalSignatureService,
    PdfSignatureExtractorService,
    CrlCacheService,
    OcspValidatorService,
    CrlValidatorService,
    CertificateRevocationCheckerService,
    CertificateChainExtractorService,
    PadesLtvService,
    SignatureImageGeneratorService,
    SignatureCoreService,

    // Events
    SignatureRequestCreatedPublisher,
    SignatureRequestCreatedConsumer,
    DocumentSignedPublisher,
    DocumentSignedConsumer,
    SignatureRequestCompletedPublisher,
    SignatureRequestCompletedConsumer,
    SignedDocumentGeneratedPublisher,
    SignedDocumentGeneratedConsumer,
  ],
  exports: [
    CreateSignatureRequestUseCase,
    ListSignatureRequestsUseCase,
    GetSignatureRequestUseCase,
    CancelSignatureRequestUseCase,
    AuthenticateAndSignUseCase,
    DeclineSignatureUseCase,
    PdfSignatureExtractorService,
    SignatureCoreService,
    // Client portal: signature image and biometric attach for a session signer
    CreateSignatureImageUseCase,
    UpdateSignerBiometricVerificationUseCase,
  ],
})
export class DocumentSignerModule {}
