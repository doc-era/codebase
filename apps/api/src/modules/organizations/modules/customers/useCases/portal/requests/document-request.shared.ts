import { HttpStatus } from '@nestjs/common';
import type { MessageKey } from '@doc-era/i18n';
import { AppException } from '../../../../../../../shared/i18n/app.exception';
import { Transaction } from 'sequelize';
import Customer from '../../../../../../../database/models/customer.model';
import CustomerAccount from '../../../../../../../database/models/customer-account.model';
import CustomerDocument from '../../../../../../../database/models/customer-document.model';
import CustomerDocumentRequest from '../../../../../../../database/models/customer-document-request.model';
import CustomerDocumentRequestFile from '../../../../../../../database/models/customer-document-request-file.model';
import CustomerServiceFlow from '../../../../../../../database/models/customer-service-flow.model';
import CustomerServiceFlowStep from '../../../../../../../database/models/customer-service-flow-step.model';
import CustomerServiceFlowStepDocument from '../../../../../../../database/models/customer-service-flow-step-document.model';
import Document from '../../../../../../../database/models/document.model';
import DocumentFolder from '../../../../../../../database/models/document-folder.model';
import Organization from '../../../../../../../database/models/organization.model';

export const NOT_AWAITING_ACTION = 'errors.portal.requests.notAwaitingAction';
export const NO_PORTAL_ACCESS = 'errors.customers.noPortalAccessYet';
export const INVALID_FOLDER = 'errors.customers.chooseClientFolder';

const MAX_FOLDER_DEPTH = 50;

export type DocumentRequestResponse = {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: string;
  rejectionReason: string | null;
  targetFolder: { id: string; name: string } | null;
  serviceFlow: { id: string; name: string } | null;
  createdAt: Date;
  submittedAt: Date | null;
  reviewedAt: Date | null;
  files: Array<{
    documentId: string;
    name: string;
    versionId: string;
    visibleInPortal: boolean;
  }>;
};

/** Today in Brazil as 'YYYY-MM-DD' (what a due date is compared against). */
export function todayInBrazil(): string {
  return new Date().toLocaleDateString('en-CA', {
    timeZone: 'America/Sao_Paulo',
  });
}

export async function findCustomerOrFail(
  customerModel: typeof Customer,
  organizationId: string,
  customerId: string,
  transaction: Transaction,
): Promise<Customer> {
  const customer = await customerModel.findOne({
    where: { id: customerId, organizationId },
    attributes: ['id', 'name', 'folderId', 'isActive'],
    transaction,
  });
  if (!customer) {
    throw new AppException(HttpStatus.NOT_FOUND, 'errors.customers.notFound');
  }
  return customer;
}

/** Locks the request row; 404 unless it is this organization's and client's. */
export async function lockRequestOrFail(
  requestModel: typeof CustomerDocumentRequest,
  params: { organizationId: string; customerId: string; requestId: string },
  transaction: Transaction,
): Promise<CustomerDocumentRequest> {
  const request = await requestModel.findOne({
    where: {
      id: params.requestId,
      organizationId: params.organizationId,
      customerId: params.customerId,
    },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!request) {
    throw new AppException(
      HttpStatus.NOT_FOUND,
      'errors.portal.requests.requestNotFound',
    );
  }
  return request;
}

export function assertStatus(
  request: CustomerDocumentRequest,
  expected: string,
): void {
  if (request.status !== expected) {
    throw new AppException(HttpStatus.CONFLICT, NOT_AWAITING_ACTION);
  }
}

/**
 * True when `folderId` is the client's folder or a live descendant of it
 * (every folder on the way up must be live and in the organization).
 */
export async function isClientFolder(
  folderModel: typeof DocumentFolder,
  organizationId: string,
  clientFolderId: string | null,
  folderId: string,
  transaction: Transaction,
): Promise<boolean> {
  if (!clientFolderId) return false;
  const visited = new Set<string>();
  let current: string | null = folderId;
  for (let i = 0; i < MAX_FOLDER_DEPTH && current; i++) {
    if (visited.has(current)) return false;
    visited.add(current);
    if (current === clientFolderId) {
      // The client folder itself must be live too.
      const root = await folderModel.findOne({
        where: { id: current, organizationId },
        attributes: ['id'],
        transaction,
      });
      return !!root;
    }
    const folder: DocumentFolder | null = await folderModel.findOne({
      where: { id: current, organizationId },
      attributes: ['id', 'parentFolderId'],
      transaction,
    });
    if (!folder) return false;
    current = folder.parentFolderId;
  }
  return false;
}

/**
 * The portal submit records a request's first file as what satisfies the
 * serviço step's expected document. Once that submission is rejected (or the
 * request is cancelled with files from a rejected submission), it no longer
 * does: drop the step links that point at this request's files, only on this
 * client's serviço steps (the customer is already checked to be the org's).
 */
export async function unlinkRequestFilesFromServiceSteps(
  fileModel: typeof CustomerDocumentRequestFile,
  customerId: string,
  requestId: string,
  transaction: Transaction,
): Promise<void> {
  const files = await fileModel.findAll({
    where: { requestId },
    attributes: ['documentId'],
    transaction,
  });
  if (files.length === 0) return;
  const steps = await CustomerServiceFlowStep.findAll({
    attributes: ['id'],
    include: [
      {
        model: CustomerServiceFlow,
        where: { customerId },
        attributes: [],
        required: true,
      },
    ],
    transaction,
  });
  if (steps.length === 0) return;
  await CustomerServiceFlowStepDocument.destroy({
    where: {
      documentId: files.map((f) => f.documentId),
      customerServiceFlowStepId: steps.map((s) => s.id),
    },
    transaction,
  });
}

/** Active portal account of the client (its email is where mails go). */
export async function findActiveAccount(
  accountModel: typeof CustomerAccount,
  organizationId: string,
  customerId: string,
  transaction: Transaction,
): Promise<CustomerAccount | null> {
  return accountModel.findOne({
    where: { organizationId, customerId, status: 'active' },
    attributes: ['id', 'email'],
    transaction,
  });
}

export async function getOrganizationOrFail(
  organizationModel: typeof Organization,
  organizationId: string,
  transaction: Transaction,
): Promise<Organization> {
  const organization = await organizationModel.findByPk(organizationId, {
    attributes: ['id', 'name', 'slug'],
    transaction,
  });
  if (!organization) {
    throw new AppException(
      HttpStatus.NOT_FOUND,
      'errors.portal.requests.organizationNotFound',
    );
  }
  return organization;
}

export function badRequest(code: MessageKey): never {
  throw new AppException(HttpStatus.BAD_REQUEST, code);
}

/** Builds the list/detail representation of requests (batched lookups). */
export async function serializeRequests(
  models: {
    folderModel: typeof DocumentFolder;
    flowModel: typeof CustomerServiceFlow;
    fileModel: typeof CustomerDocumentRequestFile;
    documentModel: typeof Document;
    customerDocumentModel: typeof CustomerDocument;
  },
  customerId: string,
  requests: CustomerDocumentRequest[],
  transaction?: Transaction,
): Promise<DocumentRequestResponse[]> {
  if (requests.length === 0) return [];

  const folderIds = [
    ...new Set(requests.map((r) => r.targetFolderId).filter(Boolean)),
  ] as string[];
  const flowIds = [
    ...new Set(requests.map((r) => r.customerServiceFlowId).filter(Boolean)),
  ] as string[];

  const [folders, flows, files] = await Promise.all([
    folderIds.length
      ? models.folderModel.findAll({
          where: { id: folderIds },
          attributes: ['id', 'name'],
          transaction,
        })
      : ([] as DocumentFolder[]),
    flowIds.length
      ? models.flowModel.findAll({
          where: { id: flowIds },
          attributes: ['id', 'name'],
          transaction,
        })
      : ([] as CustomerServiceFlow[]),
    models.fileModel.findAll({
      where: { requestId: requests.map((r) => r.id) },
      order: [['createdAt', 'ASC']],
      transaction,
    }),
  ]);

  const documentIds = [...new Set(files.map((f) => f.documentId))];
  const [documents, links] = documentIds.length
    ? await Promise.all([
        models.documentModel.findAll({
          where: { id: documentIds },
          attributes: ['id', 'name'],
          transaction,
        }),
        models.customerDocumentModel.findAll({
          where: { customerId, documentId: documentIds },
          attributes: ['documentId', 'visibleInPortal'],
          transaction,
        }),
      ])
    : [[] as Document[], [] as CustomerDocument[]];

  const folderById = new Map(folders.map((f) => [f.id, f]));
  const flowById = new Map(flows.map((f) => [f.id, f]));
  const docById = new Map(documents.map((d) => [d.id, d]));
  const visibleByDoc = new Map(
    links.map((l) => [l.documentId, l.visibleInPortal]),
  );

  return requests.map((r) => {
    const folder = r.targetFolderId ? folderById.get(r.targetFolderId) : null;
    const flow = r.customerServiceFlowId
      ? flowById.get(r.customerServiceFlowId)
      : null;
    return {
      id: r.id,
      title: r.title,
      description: r.description,
      dueDate: r.dueDate,
      status: r.status,
      rejectionReason: r.rejectionReason,
      targetFolder: folder ? { id: folder.id, name: folder.name } : null,
      serviceFlow: flow ? { id: flow.id, name: flow.name } : null,
      createdAt: r.createdAt,
      submittedAt: r.submittedAt,
      reviewedAt: r.reviewedAt,
      files: files
        .filter((f) => f.requestId === r.id && docById.has(f.documentId))
        .map((f) => ({
          documentId: f.documentId,
          name: docById.get(f.documentId)!.name,
          versionId: f.versionId,
          visibleInPortal: visibleByDoc.get(f.documentId) ?? false,
        })),
    };
  });
}
