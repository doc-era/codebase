import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import CustomerDocument from '../../../database/models/customer-document.model';
import { GetSignedUrlUseCase } from '../../storage/useCases/getSignedUrl.useCase';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import {
  portalSharedDocumentsQuery,
  portalFileOf,
  PortalSharedLink,
} from './portal-shared-documents';

type Params = {
  session: PortalSession;
  documentId: string;
  disposition?: 'inline' | 'attachment';
};

type Response = { url: string; expiresIn: number };

@Injectable()
export class GetPortalDocumentFileUseCase
  implements IUseCase<Params, Response>
{
  constructor(private readonly getSignedUrlUseCase: GetSignedUrlUseCase) {}

  public async execute({
    session,
    documentId,
    disposition = 'inline',
  }: Params): Promise<Response> {
    const link = (await CustomerDocument.findOne(
      portalSharedDocumentsQuery(session.organizationId, session.customerId, {
        documentId,
      }),
    )) as PortalSharedLink | null;
    if (!link)
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.portal.documents.documentNotFound',
      );

    // The signed copy when the client signed; else only the pinned version's
    // file, never the latest one
    return this.getSignedUrlUseCase.execute({
      storageFileId: portalFileOf(link).storageFileId,
      disposition,
    });
  }
}
