import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import BiometricVerification from '../../database/models/biometric-verification.model';
import OrganizationMember from '../../database/models/organization-member.model';
import { SignatureRequestSigner } from '../../database/models/signature-request-signer.model';
import StorageFile from '../../database/models/storage-file.model';

// Services
import { RekognitionService } from './services/rekognition.service';
import { QRCodeGeneratorService } from './services/qr-code-generator.service';

// Use Cases
import { GenerateVerificationTokenUseCase } from './useCases/generate-verification-token.useCase';
import { SubmitBiometricVerificationUseCase } from './useCases/submit-biometric-verification.useCase';
import { CheckVerificationStatusUseCase } from './useCases/check-verification-status.useCase';

// Controllers
import { GenerateQRCodeController } from './controllers/generate-qr-code.controller';
import { GenerateMemberQRCodeController } from './controllers/generate-member-qr-code.controller';
import { SubmitBiometricVerificationController } from './controllers/submit-biometric-verification.controller';
import { GetVerificationStatusController } from './controllers/get-verification-status.controller';

// Import StorageModule for file uploads
import { StorageModule } from '../storage/storage.module';
import { ConfigService } from '@nestjs/config';
import { RekognitionClient } from '@aws-sdk/client-rekognition';

@Module({
  imports: [
    SequelizeModule.forFeature([
      BiometricVerification,
      OrganizationMember,
      SignatureRequestSigner,
      StorageFile,
    ]),
    StorageModule,
  ],
  controllers: [
    GenerateQRCodeController,
    GenerateMemberQRCodeController,
    SubmitBiometricVerificationController,
    GetVerificationStatusController,
  ],
  providers: [
    {
      provide: 'REKOGNITION_CLIENT',
      useFactory: (configService: ConfigService) => {
        if (configService.get<string>('NODE_ENV') === 'test') {
          return new RekognitionClient({
            credentials: {
              accessKeyId: 'admin',
              secretAccessKey: 'admin123',
            },
            region: 'us-east-1',
          });
        }

        if (configService.get<string>('NODE_ENV') === 'development') {
          return new RekognitionClient({
            credentials: {
              accessKeyId: configService.get<string>('AWS_ACCESS_KEY_ID'),
              secretAccessKey: configService.get<string>(
                'AWS_SECRET_ACCESS_KEY',
              ),
            },
            region: 'us-east-1',
          });
        }

        return new RekognitionClient({
          region: configService.get<string>('AWS_REGION') || 'us-east-1',
        });
      },
      inject: [ConfigService],
    },
    // Services
    RekognitionService,
    QRCodeGeneratorService,

    // Use Cases
    GenerateVerificationTokenUseCase,
    SubmitBiometricVerificationUseCase,
    CheckVerificationStatusUseCase,
  ],
  exports: [
    GenerateVerificationTokenUseCase,
    SubmitBiometricVerificationUseCase,
    CheckVerificationStatusUseCase,
    RekognitionService,
  ],
})
export class BiometricVerificationModule {}
