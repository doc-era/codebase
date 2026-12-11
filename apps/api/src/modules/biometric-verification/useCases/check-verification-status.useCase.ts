import { Injectable, HttpStatus, Logger } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import BiometricVerification, {
  BiometricVerificationStatus,
} from '../../../database/models/biometric-verification.model';

type Params = {
  token: string;
};

type Response = {
  id: string;
  status: BiometricVerificationStatus;
  isMatch: boolean | null;
  similarityScore: number | null;
  confidenceScore: number | null;
  usedAt: string | null;
  expiresAt: string;
  isExpired: boolean;
  createdAt: string;
};

@Injectable()
export class CheckVerificationStatusUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(CheckVerificationStatusUseCase.name);

  constructor(
    @InjectModel(BiometricVerification)
    private readonly biometricVerificationModel: typeof BiometricVerification,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { token } = params;

    this.logger.debug(`Checking verification status for token: ${token}`);

    // Find verification by token
    const verification = await this.biometricVerificationModel.findOne({
      where: { token },
      transaction,
    });

    if (!verification) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.biometric.verificationTokenNotFound',
      );
    }

    // Check if expired
    const now = new Date();
    const isExpired = now > verification.expiresAt;

    // Auto-update status to expired if needed
    if (
      isExpired &&
      verification.verificationStatus === BiometricVerificationStatus.PENDING
    ) {
      await verification.update(
        { verificationStatus: BiometricVerificationStatus.EXPIRED },
        { transaction },
      );
    }

    this.logger.debug(
      `Verification status: ${verification.verificationStatus}, isMatch: ${verification.isMatch}`,
    );

    return {
      id: verification.id,
      status: verification.verificationStatus,
      isMatch: verification.isMatch,
      similarityScore: verification.similarityScore
        ? parseFloat(verification.similarityScore.toString())
        : null,
      confidenceScore: verification.confidenceScore
        ? parseFloat(verification.confidenceScore.toString())
        : null,
      usedAt: verification.usedAt ? verification.usedAt.toISOString() : null,
      expiresAt: verification.expiresAt.toISOString(),
      isExpired,
      createdAt: verification.createdAt.toISOString(),
    };
  }
}
