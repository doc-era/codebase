import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Locale } from '@doc-era/i18n';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { SignatureRequest } from '../../../../../database/models/signature-request.model';

type Params = {
  token: string;
  language: Locale;
};

@Injectable()
export class UpdateSignerLanguageByTokenUseCase
  implements IUseCase<Params, void>
{
  constructor(
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
  ) {}

  public async execute({ token, language }: Params): Promise<void> {
    const signer = await this.signerModel.findOne({
      where: { accessToken: token },
      include: [{ model: SignatureRequest, as: 'signatureRequest' }],
    });

    if (!signer) {
      throw new NotFoundException(
        'Token de assinatura inválido ou não encontrado',
      );
    }

    if (signer.tokenExpiresAt && new Date() > signer.tokenExpiresAt) {
      throw new BadRequestException('Token de assinatura expirado');
    }

    if (
      signer.signatureRequest.expiresAt &&
      new Date() > signer.signatureRequest.expiresAt
    ) {
      throw new BadRequestException('Solicitação de assinatura expirada');
    }

    if (signer.signatureRequest.cancelledAt) {
      throw new BadRequestException('Solicitação de assinatura cancelada');
    }

    await signer.update({ language });
  }
}
