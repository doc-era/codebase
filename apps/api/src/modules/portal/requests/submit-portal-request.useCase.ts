import { HttpStatus, Inject, Injectable, Logger } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { ConfigService } from '@nestjs/config';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectTaggingCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import Customer from '../../../database/models/customer.model';
import CustomerDocument from '../../../database/models/customer-document.model';
import CustomerDocumentRequest, {
  CustomerDocumentRequestStatus,
} from '../../../database/models/customer-document-request.model';
import CustomerDocumentRequestFile from '../../../database/models/customer-document-request-file.model';
import CustomerServiceFlow from '../../../database/models/customer-service-flow.model';
import CustomerServiceFlowStep from '../../../database/models/customer-service-flow-step.model';
import CustomerServiceFlowStepDocument from '../../../database/models/customer-service-flow-step-document.model';
import Document from '../../../database/models/document.model';
import DocumentFolder from '../../../database/models/document-folder.model';
import DocumentVersion from '../../../database/models/document-version.model';
import ServiceFlowStepDocument from '../../../database/models/service-flow-step-document.model';
import StorageFile from '../../../database/models/storage-file.model';
import { AuditAction } from '../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../database/enums/audit-resource-type.enum';
import { NotificationSeverity } from '../../../database/enums/notification-severity.enum';
import { NotificationType } from '../../../database/enums/notification-type.enum';
import { portalCreatorName } from '../../../shared/utils/content-creator';
import { AuditService } from '../../audit/audit.service';
import { listMemberIdsWithPermission } from '../../organizations/guards/list-member-ids-with-permission';
import { isClientFolder } from '../../organizations/modules/customers/useCases/portal/requests/document-request.shared';
import { EnsureCustomerFolderUseCase } from '../../organizations/modules/customers/useCases/folders/ensure-customer-folder.useCase';
import { CreateDocumentUseCase } from '../../organizations/modules/documents/useCases/documents/create-document.useCase';
import { CreateNotificationUseCase } from '../../organizations/modules/notifications/useCases/create-notification.useCase';
import { StorageQuotaService } from '../../storage/services/storage-quota.service';
import type { PortalSession } from '../auth/portal-jwt.strategy';
import {
  PORTAL_UPLOAD_COMMITTED,
  PORTAL_UPLOAD_TAG,
  portalUploadPrefix,
} from './create-portal-upload-url.useCase';
import {
  assertAcceptsUploads,
  findPortalRequestOrFail,
} from './portal-request-access';
import {
  ALLOWED_UPLOAD_TYPES,
  CONTENT_SNIFF_BYTES,
  detectContent,
  PORTAL_UPLOAD_MAX_BYTES,
  PORTAL_UPLOAD_MAX_FILES,
  portalUploadFilename,
  uploadTooLargeException,
} from './upload-content-check';

type Params = {
  session: PortalSession;
  requestId: string;
  files: Array<{ key: string; filename: string }>;
};

type Response = { status: 'submitted' };

const INVALID_FILE_CODE = 'errors.portal.requests.invalidFile';
const UUID_V4 =
  '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const ALLOWED_EXTENSIONS = new Set(
  Object.values(ALLOWED_UPLOAD_TYPES).map((t) => t.ext),
);

type Submitted = {
  requestId: string;
  title: string;
  submittedAt: Date;
  customerName: string;
};

type CheckedFile = {
  key: string;
  filename: string;
  mimeType: string;
  size: number;
};

/**
 * Turns the objects a client uploaded for a pending request into documents.
 *
 * Every object is checked before anything is written: the key must be one
 * this org and request were issued, the stored object must be within the size
 * limit with the type its key was signed for, and its first bytes must match
 * that type (a mismatching object is deleted). Then, in one transaction: the
 * quota, a `storage_files` row and a document per file (attributed to the
 * portal account, in the request's folder or the client's), shared with the
 * client and pinned to that version, the request files and the request moved
 * to `submitted`. Members holding `customers.portal_share` are notified after
 * commit. Over the storage limit, the client gets a neutral 400 (the limit is
 * the firm's billing) and those members are notified after the rollback.
 */
@Injectable()
export class SubmitPortalRequestUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(SubmitPortalRequestUseCase.name);

  constructor(
    @Inject('S3_CLIENT') private readonly s3Client: S3Client,
    private readonly configService: ConfigService,
    private readonly sequelize: Sequelize,
    private readonly storageQuotaService: StorageQuotaService,
    private readonly ensureCustomerFolderUseCase: EnsureCustomerFolderUseCase,
    private readonly createDocumentUseCase: CreateDocumentUseCase,
    private readonly createNotificationUseCase: CreateNotificationUseCase,
    private readonly auditService: AuditService,
  ) {}

  public async execute(params: Params): Promise<Response> {
    let submitted: Submitted;
    try {
      submitted = await this.sequelize.transaction((transaction) =>
        this.submit(params, transaction),
      );
    } catch (error) {
      if (error instanceof StorageQuotaBlockedException) {
        // Rolled back: tell the firm, outside the failed transaction
        await this.notifyQuotaBlocked(params.session, params.requestId);
      }
      throw error;
    }
    await this.notifyMembers(params.session, submitted);
    return { status: 'submitted' };
  }

  private async submit(
    params: Params,
    transaction: Transaction,
  ): Promise<Submitted> {
    const { session, requestId } = params;

    // Locked: a concurrent submit waits, then finds it no longer pending
    const request = await findPortalRequestOrFail(
      session,
      requestId,
      transaction,
    );
    assertAcceptsUploads(request);
    // customer_documents.linked_by_member_id is required: the client link is
    // recorded as made by the member who asked (members are never deleted,
    // so this is only a guard).
    const linkedByMemberId =
      request.createdByMemberId ?? request.reviewedByMemberId;
    if (!linkedByMemberId) {
      throw new Error(
        `Document request ${request.id} has no member to record as the client link's creator`,
      );
    }

    const files = this.parseFiles(params, request.id);
    const keysInUse = await StorageFile.count({
      where: { key: files.map((f) => f.key) },
      transaction,
    });
    if (keysInUse > 0)
      throw new AppException(HttpStatus.BAD_REQUEST, INVALID_FILE_CODE);

    const checked: CheckedFile[] = [];
    for (const file of files) {
      checked.push(await this.checkObject(file));
    }

    // The quota message speaks of the firm's plan and billing: the client
    // gets a neutral one and the firm is notified after the rollback. The
    // objects are left as they are (tagged pending, so the expiry rule
    // removes them), as for every failure that is not about their content.
    try {
      await this.storageQuotaService.assertCanStore(
        session.organizationId,
        checked.reduce((sum, f) => sum + f.size, 0),
        transaction,
      );
    } catch (error) {
      // Only the quota error itself (not any other failure of the check) is
      // reported to the client as "the firm cannot receive files".
      if (
        error instanceof AppException &&
        error.code === 'errors.storage.trialLimit'
      ) {
        throw new StorageQuotaBlockedException();
      }
      throw error;
    }

    const customer = (await Customer.findOne({
      where: { id: session.customerId, organizationId: session.organizationId },
      attributes: ['id', 'name'],
      transaction,
    }))!;
    const folderId = await this.resolveFolder(request, session, transaction);

    const now = new Date();
    const created: Array<{ documentId: string; versionId: string }> = [];
    for (const file of checked) {
      const storageFile = await StorageFile.create(
        {
          key: file.key,
          originalFilename: file.filename,
          mimeType: file.mimeType,
          size: file.size,
          folder: 'portal-uploads',
          organizationId: session.organizationId,
          uploadedBy: null,
        } as any,
        { transaction },
      );
      const document = await this.createDocumentUseCase.execute(
        {
          organizationId: session.organizationId,
          name: file.filename,
          folderId: folderId ?? undefined,
          storageFileId: storageFile.id,
          createdByCustomerAccountId: session.accountId,
        },
        transaction,
      );
      const versionId = await this.assertVersionOfOrgDocument(
        document.id,
        document.versionId,
        session.organizationId,
        transaction,
      );

      await CustomerDocument.create(
        {
          customerId: session.customerId,
          documentId: document.id,
          linkedByMemberId,
          visibleInPortal: true,
          portalVersionId: versionId,
          sharedAt: now,
          sharedByMemberId: null,
        } as any,
        { transaction },
      );
      await CustomerDocumentRequestFile.create(
        { requestId: request.id, documentId: document.id, versionId } as any,
        { transaction },
      );
      created.push({ documentId: document.id, versionId });
    }

    await this.linkToServiceStep(request, session, created[0], transaction);

    await request.update(
      {
        status: CustomerDocumentRequestStatus.SUBMITTED,
        submittedAt: now,
        rejectionReason: null,
      },
      { transaction },
    );

    await this.auditService.log(
      {
        organizationId: session.organizationId,
        customerAccountId: session.accountId,
        actor: {
          type: 'external',
          id: session.accountId,
          name: portalCreatorName(customer.name),
        },
        action: AuditAction.UPLOAD,
        resourceType: AuditResourceType.CUSTOMER,
        resourceId: session.customerId,
        metadata: {
          details: {
            documentRequest: 'submitted',
            requestId: request.id,
            title: request.title,
            documentIds: created.map((c) => c.documentId),
          },
        },
      },
      transaction,
    );

    // Last step before commit: a failure here rolls the submit back. Objects
    // tagged committed are kept by the pending-upload expiry rule (see
    // PORTAL_UPLOAD_TAG).
    //
    // Retagging before the commit means a rollback after some (or all)
    // retags succeeded — a later retag or the COMMIT itself failing — leaves
    // objects tagged committed that no row points at: orphans the expiry rule
    // never removes. That is a storage leak, never data loss. The other order
    // (commit, then retag) would risk the opposite: committed documents whose
    // objects are still tagged pending and get expired, i.e. lost files.
    for (const file of checked) {
      await this.s3Client.send(
        new PutObjectTaggingCommand({
          Bucket: this.configService.getOrThrow<string>('AWS_S3_BUCKET_NAME'),
          Key: file.key,
          Tagging: {
            TagSet: [
              { Key: PORTAL_UPLOAD_TAG, Value: PORTAL_UPLOAD_COMMITTED },
            ],
          },
        }),
      );
    }

    return {
      requestId: request.id,
      title: request.title,
      submittedAt: now,
      customerName: customer.name,
    };
  }

  /** Validates the body's keys: this org and request, issued format, no repeats. */
  private parseFiles(params: Params, requestId: string) {
    const { files, session } = params;
    if (files.length < 1 || files.length > PORTAL_UPLOAD_MAX_FILES) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.portal.requests.fileCount',
        { max: PORTAL_UPLOAD_MAX_FILES },
      );
    }
    const prefix = portalUploadPrefix(session.organizationId, requestId);
    const pattern = new RegExp(`^${UUID_V4}(\\.[a-z]+)$`);
    const seen = new Set<string>();
    return files.map(({ key, filename }) => {
      const match = key.startsWith(prefix)
        ? pattern.exec(key.slice(prefix.length))
        : null;
      if (!match || !ALLOWED_EXTENSIONS.has(match[1]) || seen.has(key)) {
        throw new AppException(HttpStatus.BAD_REQUEST, INVALID_FILE_CODE);
      }
      seen.add(key);
      // The stored (and downloaded) name always ends in the key's checked
      // type: never the extension the client typed (see portalUploadFilename)
      return {
        key,
        filename: portalUploadFilename(filename, match[1]),
        ext: match[1],
      };
    });
  }

  /** Size, type and first bytes of the uploaded object; deletes it when they lie. */
  private async checkObject(file: {
    key: string;
    filename: string;
    ext: string;
  }): Promise<CheckedFile> {
    const Bucket = this.configService.getOrThrow<string>('AWS_S3_BUCKET_NAME');
    let head: { ContentLength?: number; ContentType?: string };
    try {
      head = await this.s3Client.send(
        new HeadObjectCommand({ Bucket, Key: file.key }),
      );
    } catch (error) {
      if (isNotFound(error))
        throw new AppException(HttpStatus.BAD_REQUEST, INVALID_FILE_CODE);
      throw error;
    }

    const reject = async (error: AppException): Promise<never> => {
      await this.s3Client.send(
        new DeleteObjectCommand({ Bucket, Key: file.key }),
      );
      throw error;
    };
    const mismatch = new AppException(
      HttpStatus.BAD_REQUEST,
      'errors.portal.requests.contentMismatch',
      { filename: file.filename },
    );

    const size = Number(head.ContentLength ?? 0);
    if (size > PORTAL_UPLOAD_MAX_BYTES) {
      return reject(uploadTooLargeException(size));
    }
    // The key's extension came from the type signed into the PUT, and S3
    // stores the signed Content-Type: they must still agree.
    const mimeType = head.ContentType ?? '';
    const type = Object.prototype.hasOwnProperty.call(
      ALLOWED_UPLOAD_TYPES,
      mimeType,
    )
      ? ALLOWED_UPLOAD_TYPES[mimeType]
      : undefined;
    if (!type || type.ext !== file.ext || size === 0) {
      return reject(mismatch);
    }

    const object = await this.s3Client.send(
      new GetObjectCommand({
        Bucket,
        Key: file.key,
        Range: `bytes=0-${CONTENT_SNIFF_BYTES - 1}`,
      }),
    );
    const bytes = Buffer.from(
      (await object.Body?.transformToByteArray()) ?? new Uint8Array(),
    );
    if (detectContent(bytes) !== type.magic) {
      return reject(mismatch);
    }

    return { key: file.key, filename: file.filename, mimeType, size };
  }

  /**
   * The request's folder when it is still live and still inside this client's
   * folder (it may have been moved since the request was made); else the
   * client's folder (created now, attributed to the portal account, when
   * missing); else none.
   */
  private async resolveFolder(
    request: CustomerDocumentRequest,
    session: PortalSession,
    transaction: Transaction,
  ): Promise<string | null> {
    const liveFolder = async (id: string | null | undefined) =>
      id
        ? ((
            await DocumentFolder.findOne({
              where: { id, organizationId: session.organizationId },
              attributes: ['id'],
              transaction,
            })
          )?.id ?? null)
        : null;

    if (request.targetFolderId) {
      const owner = await Customer.findOne({
        where: {
          id: session.customerId,
          organizationId: session.organizationId,
        },
        attributes: ['folderId'],
        transaction,
      });
      if (
        await isClientFolder(
          DocumentFolder,
          session.organizationId,
          owner?.folderId ?? null,
          request.targetFolderId,
          transaction,
        )
      ) {
        return request.targetFolderId;
      }
    }

    const ensured = await this.ensureClientFolder(session, transaction);
    const clientFolder = await liveFolder(ensured);
    if (clientFolder) return clientFolder;

    // Client folders turned off since: the folder the client had, if live
    const customer = await Customer.findOne({
      where: { id: session.customerId, organizationId: session.organizationId },
      attributes: ['folderId'],
      transaction,
    });
    return liveFolder(customer?.folderId);
  }

  /**
   * The client's folder (created when missing), or null when that fails, e.g.
   * the configured clients folder was deleted: that is the firm's to fix, and
   * its message is not for the client. A savepoint keeps the transaction
   * usable after the failure.
   */
  private async ensureClientFolder(
    session: PortalSession,
    transaction: Transaction,
  ): Promise<string | null> {
    await this.sequelize.query('SAVEPOINT portal_client_folder', {
      transaction,
    });
    try {
      const folderId = await this.ensureCustomerFolderUseCase.execute(
        {
          organizationId: session.organizationId,
          customerId: session.customerId,
          creator: { customerAccountId: session.accountId },
        },
        transaction,
      );
      await this.sequelize.query('RELEASE SAVEPOINT portal_client_folder', {
        transaction,
      });
      return folderId;
    } catch (error) {
      await this.sequelize.query('ROLLBACK TO SAVEPOINT portal_client_folder', {
        transaction,
      });
      this.logger.warn(
        `Could not ensure the client folder (customer ${session.customerId}): ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return null;
    }
  }

  /**
   * customer_document_request_files has no DB check that the version belongs
   * to the document and the document to the organization: enforce it here.
   */
  private async assertVersionOfOrgDocument(
    documentId: string,
    versionId: string | undefined,
    organizationId: string,
    transaction: Transaction,
  ): Promise<string> {
    const version = versionId
      ? await DocumentVersion.findOne({
          where: { id: versionId, documentId },
          include: [
            {
              model: Document,
              where: { organizationId },
              attributes: [],
              required: true,
            },
          ],
          attributes: ['id'],
          transaction,
        })
      : null;
    if (!version) {
      throw new Error(
        `Version ${versionId} is not a version of document ${documentId} in organization ${organizationId}`,
      );
    }
    return version.id;
  }

  /**
   * A request asked from a serviço step's expected document: the expected
   * document now points at the submission's first file (as the firm-side
   * step upload records it), replacing an earlier, rejected one.
   */
  private async linkToServiceStep(
    request: CustomerDocumentRequest,
    session: PortalSession,
    first: { documentId: string; versionId: string },
    transaction: Transaction,
  ): Promise<void> {
    if (
      !request.customerServiceFlowStepId ||
      !request.serviceFlowStepDocumentId
    ) {
      return;
    }
    const step = await CustomerServiceFlowStep.findOne({
      where: { id: request.customerServiceFlowStepId },
      include: [
        {
          model: CustomerServiceFlow,
          where: { customerId: session.customerId },
          attributes: [],
          required: true,
        },
      ],
      transaction,
    });
    const expected = step
      ? await ServiceFlowStepDocument.findOne({
          where: {
            id: request.serviceFlowStepDocumentId,
            stepId: step.serviceFlowStepId,
          },
          attributes: ['id'],
          transaction,
        })
      : null;
    if (!step || !expected) return;

    const existing = await CustomerServiceFlowStepDocument.findOne({
      where: {
        customerServiceFlowStepId: step.id,
        serviceFlowStepDocumentId: expected.id,
      },
      transaction,
    });
    if (existing) {
      await existing.update(first, { transaction });
    } else {
      await CustomerServiceFlowStepDocument.create(
        {
          customerServiceFlowStepId: step.id,
          serviceFlowStepDocumentId: expected.id,
          ...first,
        } as any,
        { transaction },
      );
    }
  }

  /** In-app notification to the members who handle portal sharing. */
  private async notifyMembers(
    session: PortalSession,
    submitted: Submitted,
  ): Promise<void> {
    // Committed: a notification failure must not turn the submit into a 500
    let memberIds: string[] = [];
    try {
      memberIds = await listMemberIdsWithPermission(
        session.organizationId,
        'customers.portal_share',
      );
    } catch (error) {
      this.logNotifyError(submitted.requestId, error);
      return;
    }
    for (const memberId of memberIds) {
      try {
        await this.createNotificationUseCase.execute({
          organizationId: session.organizationId,
          type: NotificationType.DOCUMENT_REQUEST_SUBMITTED,
          messageKey: 'notifications.portal.documentUploaded',
          messageParams: {
            customerName: submitted.customerName,
            documentTitle: submitted.title,
          },
          metadata: {
            customerId: session.customerId,
            requestId: submitted.requestId,
          },
          targetMemberId: memberId,
          isSystem: true,
          // dedup_key is unique across all notifications: one per member
          dedupKey: `request-submitted:${submitted.requestId}:${submitted.submittedAt.toISOString()}:${memberId}`,
        });
      } catch (error) {
        this.logNotifyError(submitted.requestId, error);
      }
    }
  }

  /**
   * In-app notification, to the members who handle portal sharing, that a
   * client's upload was refused for the storage limit (at most one per
   * request, member and day).
   */
  private async notifyQuotaBlocked(
    session: PortalSession,
    requestId: string,
  ): Promise<void> {
    try {
      const memberIds = await listMemberIdsWithPermission(
        session.organizationId,
        'customers.portal_share',
      );
      const day = new Date().toISOString().slice(0, 10);
      for (const memberId of memberIds) {
        try {
          await this.createNotificationUseCase.execute({
            organizationId: session.organizationId,
            // No dedicated type: a generic one avoids an enum migration
            type: NotificationType.SYSTEM_ANNOUNCEMENT,
            severity: NotificationSeverity.WARNING,
            messageKey: 'notifications.portal.uploadBlocked',
            metadata: { customerId: session.customerId, requestId },
            targetMemberId: memberId,
            isSystem: true,
            dedupKey: `request-quota-blocked:${requestId}:${day}:${memberId}`,
          });
        } catch (error) {
          this.logNotifyError(requestId, error);
        }
      }
    } catch (error) {
      this.logNotifyError(requestId, error);
    }
  }

  private logNotifyError(requestId: string, error: unknown) {
    this.logger.error(
      `Failed to notify members about portal request ${requestId}`,
      error instanceof Error ? error.stack : '',
    );
  }
}

/** The storage limit refused a client's upload; the message names no plan. */
class StorageQuotaBlockedException extends AppException {
  constructor() {
    super(HttpStatus.BAD_REQUEST, 'errors.portal.requests.storageBlocked');
  }
}

function isNotFound(error: unknown): boolean {
  const e = error as { name?: string; $metadata?: { httpStatusCode?: number } };
  return (
    e?.name === 'NotFound' ||
    e?.name === 'NoSuchKey' ||
    e?.$metadata?.httpStatusCode === 404
  );
}
