import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import DocumentVersion from '../../../database/models/document-version.model';
import { SignedDocumentVersion } from '../../../database/models/signed-document-version.model';
import { SignatureRequestStatus } from '../../../database/models/signature-request.model';
import { GetSignedUrlUseCase } from '../../storage/useCases/getSignedUrl.useCase';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import { isDocumentSharedWithClient } from './portal-signature-item';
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
    let storageFileId: string | undefined;
    if (request.status === SignatureRequestStatus.COMPLETED) {
      // Once completed, the file is the client's signed copy: served only
      // while the document is shared with the client (unsharing it in
      // Documentos hides it here too). Pending requests serve the original.
      if (!(await isDocumentSharedWithClient(session, request.documentId))) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.portal.signatures.signatureNotFound',
        );
      }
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
    if (!storageFileId)
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.portal.signatures.fileNotFound',
      );

    return this.getSignedUrlUseCase.execute({ storageFileId, disposition });
  }
}
