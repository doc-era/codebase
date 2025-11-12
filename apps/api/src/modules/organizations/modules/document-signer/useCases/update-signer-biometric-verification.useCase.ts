import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import BiometricVerification, {
  BiometricVerificationStatus,
} from '../../../../../database/models/biometric-verification.model';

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
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { token, biometricVerificationId } = params;

    // 1. Find the signer by access token
    const signer = await this.signerModel.findOne({
      where: { accessToken: token },
      transaction,
    });

    if (!signer) {
      throw new NotFoundException('Assinante não encontrado para este token');
    }

    // Check if token is expired
    if (signer.tokenExpiresAt && new Date() > signer.tokenExpiresAt) {
      throw new BadRequestException('Token de assinatura expirado');
    }

    // 2. Find the biometric verification record
    const verification = await this.biometricVerificationModel.findOne({
      where: { id: biometricVerificationId },
      transaction,
    });

    if (!verification) {
      throw new NotFoundException('Verificação biométrica não encontrada');
    }

    // 3. Validate verification status
    if (
      verification.verificationStatus !== BiometricVerificationStatus.COMPLETED
    ) {
      throw new BadRequestException(
        'A verificação biométrica ainda não foi concluída',
      );
    }

    if (!verification.isMatch) {
      throw new BadRequestException(
        'A verificação biométrica não resultou em uma correspondência',
      );
    }

    // 4. Update the signer
    await signer.update({ biometricVerificationId }, { transaction });

    this.logger.log(
      `Signer ${signer.id} updated with biometricVerificationId: ${biometricVerificationId}`,
    );

    return {
      success: true,
      signerId: signer.id,
      biometricVerificationId,
    };
  }
}

