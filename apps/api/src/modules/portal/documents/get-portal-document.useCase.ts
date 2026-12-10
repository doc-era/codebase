import { Injectable, NotFoundException } from '@nestjs/common';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import CustomerDocument from '../../../database/models/customer-document.model';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import {
  portalSharedDocumentsQuery,
  PortalSharedLink,
} from './portal-shared-documents';

type Params = { session: PortalSession; documentId: string };

type Response = {
  id: string;
  name: string;
  sharedAt: string;
  mimeType: string;
  size: number;
};

@Injectable()
export class GetPortalDocumentUseCase implements IUseCase<Params, Response> {
  public async execute({ session, documentId }: Params): Promise<Response> {
    const link = (await CustomerDocument.findOne(
      portalSharedDocumentsQuery(session.organizationId, session.customerId, {
        documentId,
      }),
    )) as PortalSharedLink | null;
    if (!link) throw new NotFoundException('Documento não encontrado');

    return {
      id: link.document.id,
      name: link.document.name,
      sharedAt: (link.sharedAt ?? link.createdAt).toISOString(),
      mimeType: link.portalVersion.storageFile.mimeType,
      size: Number(link.portalVersion.storageFile.size),
    };
  }
}
