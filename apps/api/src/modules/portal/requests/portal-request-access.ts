import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { Op, Transaction } from 'sequelize';
import CustomerDocumentRequest, {
  CustomerDocumentRequestStatus,
} from '../../../database/models/customer-document-request.model';
import { assertStatus } from '../../organizations/modules/customers/useCases/portal/requests/document-request.shared';
import type { PortalSession } from '../auth/portal-jwt.strategy';

/**
 * The session client's request, or 404 (same answer for another client's or
 * organization's request and for a cancelled one, which the client no longer
 * sees). With a transaction the row is locked.
 */
export async function findPortalRequestOrFail(
  session: PortalSession,
  requestId: string,
  transaction?: Transaction,
): Promise<CustomerDocumentRequest> {
  const request = await CustomerDocumentRequest.findOne({
    where: {
      id: requestId,
      organizationId: session.organizationId,
      customerId: session.customerId,
      status: { [Op.ne]: CustomerDocumentRequestStatus.CANCELLED },
    },
    transaction,
    ...(transaction ? { lock: transaction.LOCK.UPDATE } : {}),
  });
  if (!request) {
    throw new AppException(
      HttpStatus.NOT_FOUND,
      'errors.portal.requests.requestNotFound',
    );
  }
  return request;
}

/** Only a pending request takes uploads (409 otherwise). */
export function assertAcceptsUploads(request: CustomerDocumentRequest): void {
  assertStatus(request, CustomerDocumentRequestStatus.PENDING);
}
