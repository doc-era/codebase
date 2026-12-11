import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Locale } from '@doc-era/i18n';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { SignatureRequest } from '../../../../../database/models/signature-request.model';
import { Document } from '../../../../../database/models/document.model';
import User from '../../../../../database/models/user.model';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { Organization } from '../../../../../database/models/organization.model';

type Params = {
  token: string;
};

type Response = {
  signerName: string;
  documentName: string;
  organizationName: string;
  organizationId: string;
  requesterName: string;
  status: 'pending' | 'signed' | 'declined';
  expiresAt: string | null;
  message: string | null;
  language: Locale;
};

@Injectable()
export class GetSignatureInfoByTokenUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    private readonly i18n: I18nService,
  ) {}

  public async execute({ token }: Params): Promise<Response> {
    // Find signer by access token
    const signer = await this.signerModel.findOne({
      where: {
        accessToken: token,
      },
      include: [
        {
          model: SignatureRequest,
          as: 'signatureRequest',
          include: [
            {
              model: Document,
              as: 'document',
            },
            {
              model: User,
              as: 'requestedBy',
            },
            {
              model: Organization,
              as: 'organization',
            },
          ],
        },
      ],
    });

    if (!signer) {
      throw new NotFoundException(
        'Token de assinatura inválido ou não encontrado',
      );
    }

    // Check if token is expired
    if (signer.tokenExpiresAt && new Date() > signer.tokenExpiresAt) {
      throw new BadRequestException('Token de assinatura expirado');
    }

    // Check if signature request is expired
    if (
      signer.signatureRequest.expiresAt &&
      new Date() > signer.signatureRequest.expiresAt
    ) {
      throw new BadRequestException('Solicitação de assinatura expirada');
    }

    // Check if signature request is cancelled
    if (signer.signatureRequest.cancelledAt) {
      throw new BadRequestException('Solicitação de assinatura cancelada');
    }

    return {
      signerName: signer.name,
      documentName: signer.signatureRequest.document.name,
      organizationName: signer.signatureRequest.organization.name,
      organizationId: signer.signatureRequest.organization.id,
      requesterName: [
        signer.signatureRequest.requestedBy.firstName,
        signer.signatureRequest.requestedBy.lastName,
      ]
        .filter(Boolean)
        .join(' '),
      status: signer.status,
      expiresAt: signer.signatureRequest.expiresAt
        ? signer.signatureRequest.expiresAt.toISOString()
        : null,
      message: signer.signatureRequest.message,
      language: await this.i18n.localeForSigner(signer.id),
    };
  }
}
