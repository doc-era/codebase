import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { UserCertificate } from '../../../../database/models/user-certificate.model';
import { SharedModule } from '../../../../shared/shared.module';
import { UploadCertificateController } from './controllers/upload-certificate.controller';
import { ListCertificatesController } from './controllers/list-certificates.controller';
import { DeleteCertificateController } from './controllers/delete-certificate.controller';
import { CertificateValidationService } from './services/certificate-validation.service';
import { UploadCertificateUseCase } from './useCases/upload-certificate.useCase';
import { ListCertificatesUseCase } from './useCases/list-certificates.useCase';
import { DeleteCertificateUseCase } from './useCases/delete-certificate.useCase';
import { GetDecryptedCertificateUseCase } from './useCases/get-decrypted-certificate.useCase';

@Module({
  imports: [SequelizeModule.forFeature([UserCertificate]), SharedModule],
  controllers: [
    UploadCertificateController,
    ListCertificatesController,
    DeleteCertificateController,
  ],
  providers: [
    CertificateValidationService,
    UploadCertificateUseCase,
    ListCertificatesUseCase,
    DeleteCertificateUseCase,
    GetDecryptedCertificateUseCase,
  ],
  exports: [GetDecryptedCertificateUseCase],
})
export class CertificatesModule {}
