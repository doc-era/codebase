import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';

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
      throw new NotFoundException(
        'Assinante não encontrado para este token',
      );
    }

    // Check if token is expired
    if (signer.tokenExpiresAt && new Date() > signer.tokenExpiresAt) {
      throw new BadRequestException('Token de assinatura expirado');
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

