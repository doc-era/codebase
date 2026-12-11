import { Injectable, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { AppException } from '../../../../../shared/i18n/app.exception';

type Params = {
  token: string;
};

type Response = {
  id: string;
  signatureRequestId: string;
  name: string;
  email: string;
  status: 'pending' | 'signed' | 'declined';
  biometricVerificationId: string | null;
  signedAt: Date | null;
  declinedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class GetSignerStatusByTokenUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
  ) {}

  public async execute({ token }: Params): Promise<Response> {
    // Find signer by access token
    const signer = await this.signerModel.findOne({
      where: {
        accessToken: token,
      },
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

    return {
      id: signer.id,
      signatureRequestId: signer.signatureRequestId,
      name: signer.name,
      email: signer.email,
      status: signer.status,
      biometricVerificationId: signer.biometricVerificationId,
      signedAt: signer.signedAt,
      declinedAt: signer.declinedAt,
      createdAt: signer.createdAt,
      updatedAt: signer.updatedAt,
    };
  }
}
