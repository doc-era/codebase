import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import BiometricVerification, {
  BiometricVerificationStatus,
} from '../../../../../database/models/biometric-verification.model';
import { AppException } from '../../../../../shared/i18n/app.exception';

type Params = {
  token: string;
  biometricVerificationId: string;
};

type Response = {
  success: boolean;
  signerId: string;
  biometricVerificationId: string;
};

@Injectable()
export class UpdateSignerBiometricVerificationUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(
    UpdateSignerBiometricVerificationUseCase.name,
  );

  constructor(
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    @InjectModel(BiometricVerification)
    private readonly biometricVerificationModel: typeof BiometricVerification,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { token, biometricVerificationId } = params;

    // 1. Find the signer by access token
    const signer = await this.signerModel.findOne({
      where: { accessToken: token },
      transaction,
    });

    if (!signer) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.signerNotFoundForToken',
      );
    }

    // Check if token is expired
    if (signer.tokenExpiresAt && new Date() > signer.tokenExpiresAt) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.signing.tokenExpired',
      );
    }

    await this.attachToSigner(signer, biometricVerificationId, transaction);

    return {
      success: true,
      signerId: signer.id,
      biometricVerificationId,
    };
  }

  /**
   * Attaches a biometric verification to a signer the caller already
   * authenticated (by token above, or by the client portal session): it must
   * be bound to this signer, unconsumed, COMPLETED and a match. Consumes it.
   */
  public async attachToSigner(
    signer: SignatureRequestSigner,
    biometricVerificationId: string,
    transaction: Transaction,
  ): Promise<void> {
    // Find the biometric verification record, locked so two concurrent
    // attaches cannot both consume it
    const verification = await this.biometricVerificationModel.findOne({
      where: { id: biometricVerificationId },
      lock: transaction.LOCK.UPDATE,
      transaction,
    });

    if (!verification) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.biometric.notFound');
    }

    // The verification must have been generated for this signer
    if (verification.signatureRequestSignerId !== signer.id) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.biometric.notOwned',
      );
    }

    if (verification.consumedAt) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.biometric.alreadyUsed',
      );
    }

    // Validate verification status
    if (
      verification.verificationStatus !== BiometricVerificationStatus.COMPLETED
    ) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.biometric.notCompleted',
      );
    }

    if (!verification.isMatch) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.biometric.noMatch',
      );
    }

    // Consume the verification and update the signer
    await verification.update({ consumedAt: new Date() }, { transaction });
    await signer.update({ biometricVerificationId }, { transaction });

    this.logger.log(
      `Signer ${signer.id} updated with biometricVerificationId: ${biometricVerificationId}`,
    );
  }
}
