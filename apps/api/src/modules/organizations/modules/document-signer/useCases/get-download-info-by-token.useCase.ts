import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { SignatureRequest } from '../../../../../database/models/signature-request.model';
import { Document } from '../../../../../database/models/document.model';
import { Organization } from '../../../../../database/models/organization.model';
import { AppException } from '../../../../../shared/i18n/app.exception';

type Params = {
  token: string;
};

type Response = {
  documentName: string;
  organizationName: string;
  signerName: string;
  signerEmail: string;
};

/**
 * Use case to get download information by access token
 * Used by external users to view document details before downloading
 */
@Injectable()
export class GetDownloadInfoByTokenUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(GetDownloadInfoByTokenUseCase.name);

  constructor(
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
  ) {}

  public async execute({ token }: Params): Promise<Response> {
    this.logger.log(`Fetching download info for token: ${token}`);

    const signer = await this.signerModel.findOne({
      where: { accessToken: token, isExternal: true },
      include: [
        {
          model: SignatureRequest,
          as: 'signatureRequest',
          where: { status: 'completed' }, // Only allow download if request is completed
          include: [
            { model: Document, as: 'document' },
            { model: Organization, as: 'organization' },
          ],
        },
      ],
    });

    if (!signer) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.downloadTokenInvalid',
      );
    }

    return {
      documentName: signer.signatureRequest.document.name,
      organizationName: signer.signatureRequest.organization.name,
      signerName: signer.name,
      signerEmail: signer.email,
    };
  }
}
