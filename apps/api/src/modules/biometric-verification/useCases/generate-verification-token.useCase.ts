import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import * as crypto from 'crypto';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import BiometricVerification, {
  BiometricVerificationStatus,
} from '../../../database/models/biometric-verification.model';
import { QRCodeGeneratorService } from '../services/qr-code-generator.service';

type Params = {
  organizationId?: string;
  context?: string; // Optional context for future use (e.g., "member_verification", "signer_verification")
};

type Response = {
  id: string;
  token: string;
  qrCodeDataUrl: string;
  verificationUrl: string;
  expiresAt: string;
  status: BiometricVerificationStatus;
  createdAt: string;
};

@Injectable()
export class GenerateVerificationTokenUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(GenerateVerificationTokenUseCase.name);

  constructor(
    @InjectModel(BiometricVerification)
    private readonly biometricVerificationModel: typeof BiometricVerification,
    private readonly qrCodeGeneratorService: QRCodeGeneratorService,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    // Transaction wrapper for data consistency
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { organizationId, context } = params;

    this.logger.log(
      `Generating biometric verification token for organization: ${organizationId || 'none'}, context: ${context || 'none'}`,
    );

    // Generate a secure random token (64 characters hex)
    const token = crypto.randomBytes(32).toString('hex');

    // Set expiration to 24 hours from now
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);

    // Create biometric verification record
    const verification = await this.biometricVerificationModel.create(
      {
        token,
        expiresAt,
        verificationStatus: BiometricVerificationStatus.PENDING,
        documentPhotoFileId: null,
        selfiePhotoFileId: null,
        similarityScore: null,
        confidenceScore: null,
        isMatch: null,
        usedAt: null,
        rekognitionResponse: null,
        ipAddress: null,
        userAgent: null,
        notificationSent: false,
      },
      { transaction },
    );

    this.logger.debug(
      `Created verification record with ID: ${verification.id}`,
    );

    // Generate QR code (outside transaction as it doesn't involve DB)
    const qrCodeDataUrl =
      await this.qrCodeGeneratorService.generateQRCode(token);
    const verificationUrl =
      this.qrCodeGeneratorService.getVerificationUrl(token);

    this.logger.log(
      `Biometric verification token generated successfully: ${verification.id}`,
    );

    return {
      id: verification.id,
      token: verification.token,
      qrCodeDataUrl,
      verificationUrl,
      expiresAt: verification.expiresAt.toISOString(),
      status: verification.verificationStatus,
      createdAt: verification.createdAt.toISOString(),
    };
  }
}
