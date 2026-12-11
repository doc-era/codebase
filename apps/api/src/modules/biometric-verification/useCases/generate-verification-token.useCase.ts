import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import * as crypto from 'crypto';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import BiometricVerification, {
  BiometricVerificationStatus,
} from '../../../database/models/biometric-verification.model';
import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../database/models/signature-request-signer.model';
import OrganizationMember from '../../../database/models/organization-member.model';
import { QRCodeGeneratorService } from '../services/qr-code-generator.service';

/**
 * Every verification is bound to the subject it is generated for, either an
 * external signer (identified by their signing access token, or by id when
 * the caller already authorized them, e.g. the client portal session) or the
 * authenticated user's membership in an organization. Only that subject can
 * later attach the verification.
 */
type Params =
  | { signerToken: string }
  /** The caller guarantees the signer belongs to the authenticated party. */
  | { signerId: string }
  | { organizationId: string; userId: string };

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
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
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

    const subject = await this.resolveSubject(params, transaction);

    this.logger.log(
      `Generating biometric verification token for ${subject.signatureRequestSignerId ? `signer ${subject.signatureRequestSignerId}` : `member ${subject.organizationMemberId}`}`,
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
        signatureRequestSignerId: subject.signatureRequestSignerId,
        organizationMemberId: subject.organizationMemberId,
        consumedAt: null,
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

  private async resolveSubject(
    params: Params,
    transaction: Transaction,
  ): Promise<{
    signatureRequestSignerId: string | null;
    organizationMemberId: string | null;
  }> {
    if ('signerToken' in params && params.signerToken) {
      const signer = await this.signerModel.findOne({
        where: { accessToken: params.signerToken },
        transaction,
      });

      if (!signer) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.signing.signerNotFoundForToken',
        );
      }

      if (signer.tokenExpiresAt && new Date() > signer.tokenExpiresAt) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.signing.tokenExpired',
        );
      }

      if (signer.status !== SignerStatus.PENDING) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.biometric.signerCannotVerify',
        );
      }

      return {
        signatureRequestSignerId: signer.id,
        organizationMemberId: null,
      };
    }

    if ('signerId' in params && params.signerId) {
      const signer = await this.signerModel.findByPk(params.signerId, {
        transaction,
      });

      if (!signer) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.biometric.signerNotFound',
        );
      }

      if (signer.status !== SignerStatus.PENDING) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.biometric.signerCannotVerify',
        );
      }

      return {
        signatureRequestSignerId: signer.id,
        organizationMemberId: null,
      };
    }

    if ('organizationId' in params && params.organizationId && params.userId) {
      const member = await this.memberModel.findOne({
        where: {
          organizationId: params.organizationId,
          userId: params.userId,
          isActive: true,
        },
        transaction,
      });

      if (!member) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.biometric.memberNotFound',
        );
      }

      return {
        signatureRequestSignerId: null,
        organizationMemberId: member.id,
      };
    }

    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'errors.biometric.subjectRequired',
    );
  }
}
