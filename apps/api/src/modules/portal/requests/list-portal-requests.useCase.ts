import { Injectable } from '@nestjs/common';
import { Op } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import CustomerDocument from '../../../database/models/customer-document.model';
import CustomerDocumentRequest, {
  CustomerDocumentRequestStatus,
} from '../../../database/models/customer-document-request.model';
import CustomerDocumentRequestFile from '../../../database/models/customer-document-request-file.model';
import CustomerServiceFlow from '../../../database/models/customer-service-flow.model';
import Document from '../../../database/models/document.model';
import DocumentFolder from '../../../database/models/document-folder.model';
import { serializeRequests } from '../../organizations/modules/customers/useCases/portal/requests/document-request.shared';
import type { PortalSession } from '../auth/portal-jwt.strategy';

type Params = { session: PortalSession };

type Response = {
  items: Array<{
    id: string;
    title: string;
    description: string | null;
    dueDate: string | null;
    status: 'pending' | 'submitted' | 'accepted';
    rejectionReason: string | null;
    createdAt: Date;
    submittedAt: Date | null;
    files: Array<{ documentId: string; name: string }>;
  }>;
};

/**
 * The session client's requests (cancelled ones are hidden): pending first,
 * by due date (none last), then the others newest first. Files are the ones
 * the client still sees (a rejection hides them).
 */
@Injectable()
export class ListPortalRequestsUseCase implements IUseCase<Params, Response> {
  public async execute({ session }: Params): Promise<Response> {
    const requests = await CustomerDocumentRequest.findAll({
      where: {
        organizationId: session.organizationId,
        customerId: session.customerId,
        status: { [Op.ne]: CustomerDocumentRequestStatus.CANCELLED },
      },
    });

    const pending = (r: CustomerDocumentRequest) =>
      r.status === CustomerDocumentRequestStatus.PENDING;
    const byCreatedDesc = (
      a: CustomerDocumentRequest,
      b: CustomerDocumentRequest,
    ) =>
      b.createdAt.getTime() - a.createdAt.getTime() || a.id.localeCompare(b.id);
    requests.sort((a, b) => {
      if (pending(a) !== pending(b)) return pending(a) ? -1 : 1;
      if (pending(a) && a.dueDate !== b.dueDate) {
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate < b.dueDate ? -1 : 1;
      }
      return byCreatedDesc(a, b);
    });

    const serialized = await serializeRequests(
      {
        folderModel: DocumentFolder,
        flowModel: CustomerServiceFlow,
        fileModel: CustomerDocumentRequestFile,
        documentModel: Document,
        customerDocumentModel: CustomerDocument,
      },
      session.customerId,
      requests,
    );

    return {
      items: serialized.map((r) => ({
        id: r.id,
        title: r.title,
        description: r.description,
        dueDate: r.dueDate,
        status: r.status as Response['items'][number]['status'],
        rejectionReason: r.rejectionReason,
        createdAt: r.createdAt,
        submittedAt: r.submittedAt,
        files: r.files
          .filter((f) => f.visibleInPortal)
          .map((f) => ({ documentId: f.documentId, name: f.name })),
      })),
    };
  }
}
