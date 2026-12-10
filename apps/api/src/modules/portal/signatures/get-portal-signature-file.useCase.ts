import { Injectable, NotFoundException } from '@nestjs/common';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import DocumentVersion from '../../../database/models/document-version.model';
import { SignedDocumentVersion } from '../../../database/models/signed-document-version.model';
import { SignerStatus } from '../../../database/models/signature-request-signer.model';
import { SignatureRequestStatus } from '../../../database/models/signature-request.model';
import { GetSignedUrlUseCase } from '../../storage/useCases/getSignedUrl.useCase';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import { findPortalSignerOrFail } from './portal-signer-access';

type Params = {
  session: PortalSession;
  signerId: string;
  disposition?: 'inline' | 'attachment';
};
type Response = { url: string; expiresIn: number };

@Injectable()
export class GetPortalSignatureFileUseCase
  implements IUseCase<Params, Response>
{
  constructor(private readonly getSignedUrlUseCase: GetSignedUrlUseCase) {}

  public async execute({
    session,
    signerId,
    disposition = 'inline',
  }: Params): Promise<Response> {
    const signer = await findPortalSignerOrFail(session, signerId);
    const request = signer.signatureRequest;
    if (
      signer.status === SignerStatus.DECLINED ||
      request.status === SignatureRequestStatus.CANCELLED ||
      request.status === SignatureRequestStatus.EXPIRED
    ) {
      throw new NotFoundException('Assinatura não encontrada');
    }

    let storageFileId: string | undefined;
    if (request.status === SignatureRequestStatus.COMPLETED) {
      const signed = await SignedDocumentVersion.findOne({
        where: { signatureRequestId: request.id },
      });
      storageFileId = signed?.storageFileId;
    }
    if (!storageFileId) {
      const version = await DocumentVersion.findOne({
        where: {
          id: request.documentVersionId,
          documentId: request.documentId,
        },
      });
      storageFileId = version?.storageFileId;
    }
    if (!storageFileId) throw new NotFoundException('Arquivo não encontrado');

    return this.getSignedUrlUseCase.execute({ storageFileId, disposition });
  }
}
