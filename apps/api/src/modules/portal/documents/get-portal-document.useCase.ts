import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import CustomerDocument from '../../../database/models/customer-document.model';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import {
  buildPortalFolderIndex,
  portalBreadcrumb,
} from './portal-folder-index';
import {
  portalSharedDocumentsQuery,
  portalFileOf,
  PortalSharedLink,
} from './portal-shared-documents';

type Params = { session: PortalSession; documentId: string };

type Response = {
  id: string;
  name: string;
  sharedAt: string;
  mimeType: string;
  size: number;
  signed: boolean;
  breadcrumb: Array<{ id: string; name: string }>;
};

@Injectable()
export class GetPortalDocumentUseCase implements IUseCase<Params, Response> {
  public async execute({ session, documentId }: Params): Promise<Response> {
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

    const index = await buildPortalFolderIndex(
      session.organizationId,
      session.customerId,
    );
    return {
      id: link.document.id,
      name: link.document.name,
      sharedAt: (link.sharedAt ?? link.createdAt).toISOString(),
      mimeType: portalFileOf(link).mimeType,
      size: portalFileOf(link).size,
      signed: portalFileOf(link).signed,
      breadcrumb: portalBreadcrumb(
        index,
        index.folderOfDocument.get(link.document.id) ?? null,
      ),
    };
  }
}
