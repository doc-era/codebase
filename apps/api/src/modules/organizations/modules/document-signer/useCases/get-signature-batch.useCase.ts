import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { visibleDocumentIds } from '../../../../../shared/utils/document-visibility.loader';
import { reachableSignatureRequest } from '../../../../../shared/utils/purged-documents';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { SignatureBatch } from '../../../../../database/models/signature-batch.model';
import {
  SignatureRequest,
  SignatureRequestStatus,
} from '../../../../../database/models/signature-request.model';
import Document from '../../../../../database/models/document.model';
import DocumentVersion from '../../../../../database/models/document-version.model';
import User from '../../../../../database/models/user.model';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';

type Params = {
  batchId: string;
  organizationId: string;
  /** Documents this user may not see are left out of the list (counted in hiddenCount). */
  userId: string;
};

type SignatureRequestSummary = {
  id: string;
  documentId: string;
  documentName: string;
  documentVersionId: string;
  versionNumber: number;
  status: SignatureRequestStatus;
  signersCount: number;
  signedCount: number;
  createdAt: Date;
};

type Response = {
  /** Requests in the batch for documents this user may not see. */
  hiddenCount: number;
  id: string;
  organizationId: string;
  createdByUserId: string;
  createdBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  totalDocuments: number;
  status: string;
  createdAt: Date;
  statistics: {
    pending: number;
    inProgress: number;
    completed: number;
    cancelled: number;
    expired: number;
  };
  signatureRequests: SignatureRequestSummary[];
};

@Injectable()
export class GetSignatureBatchUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(SignatureBatch)
    private readonly signatureBatchModel: typeof SignatureBatch,
    @InjectModel(SignatureRequest)
    private readonly signatureRequestModel: typeof SignatureRequest,
    private readonly sequelize: Sequelize,
  ) {}

  private calculateBatchStatus(requests: SignatureRequest[]): string {
    if (requests.length === 0) return 'pending';

    const allCompleted = requests.every(
      (r) => r.status === SignatureRequestStatus.COMPLETED,
    );
    if (allCompleted) return 'completed';

    const allCancelled = requests.every(
      (r) => r.status === SignatureRequestStatus.CANCELLED,
    );
    if (allCancelled) return 'cancelled';

    const hasInProgressOrCompleted = requests.some(
      (r) =>
        r.status === SignatureRequestStatus.IN_PROGRESS ||
        r.status === SignatureRequestStatus.COMPLETED,
    );
    if (hasInProgressOrCompleted) return 'in_progress';

    return 'pending';
  }

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { batchId, organizationId, userId } = params;

    // Fetch batch with creator information
    const batch = await this.signatureBatchModel.findOne({
      where: { id: batchId, organizationId },
      include: [
        {
          model: User,
          as: 'createdBy',
          attributes: ['id', 'firstName', 'lastName', 'email'],
        },
      ],
      transaction,
    });

    if (!batch) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.signing.batchNotFound',
      );
    }

    // Fetch all signature requests for this batch
    const signatureRequests = await this.signatureRequestModel.findAll({
      // Purged documents/versions (kept as signing evidence) are gone for the org.
      where: { batchId, ...reachableSignatureRequest() },
      include: [
        {
          model: Document,
          as: 'document',
          attributes: ['id', 'name'],
        },
        {
          model: DocumentVersion,
          as: 'documentVersion',
          attributes: ['id', 'versionNumber'],
        },
        {
          model: SignatureRequestSigner,
          as: 'signers',
          attributes: ['id', 'status'],
        },
      ],
      order: [['createdAt', 'ASC']],
      transaction,
    });

    // Leave out documents this user may not see (they still count in the totals).
    const visible = await visibleDocumentIds(
      this.sequelize,
      organizationId,
      userId,
      signatureRequests.map((r) => r.documentId),
    );
    const shown = signatureRequests.filter(
      (r) => visible.has(r.documentId) || r.requestedByUserId === userId,
    );

    // Build summary for each signature request
    const requestSummaries: SignatureRequestSummary[] = shown.map(
      (request) => ({
        id: request.id,
        documentId: request.documentId,
        documentName: request.document.name,
        documentVersionId: request.documentVersionId,
        versionNumber: request.documentVersion.versionNumber,
        status: request.status,
        signersCount: request.signers.length,
        signedCount: request.signers.filter((s) => s.status === 'signed')
          .length,
        createdAt: request.createdAt,
      }),
    );

    // Calculate statistics
    const statistics = {
      pending: signatureRequests.filter(
        (r) => r.status === SignatureRequestStatus.PENDING,
      ).length,
      inProgress: signatureRequests.filter(
        (r) => r.status === SignatureRequestStatus.IN_PROGRESS,
      ).length,
      completed: signatureRequests.filter(
        (r) => r.status === SignatureRequestStatus.COMPLETED,
      ).length,
      cancelled: signatureRequests.filter(
        (r) => r.status === SignatureRequestStatus.CANCELLED,
      ).length,
      expired: signatureRequests.filter(
        (r) => r.status === SignatureRequestStatus.EXPIRED,
      ).length,
    };

    const batchStatus = this.calculateBatchStatus(signatureRequests);

    return {
      id: batch.id,
      organizationId: batch.organizationId,
      createdByUserId: batch.createdByUserId,
      createdBy: {
        id: batch.createdBy.id,
        firstName: batch.createdBy.firstName,
        lastName: batch.createdBy.lastName,
        email: batch.createdBy.email,
      },
      totalDocuments: batch.totalDocuments,
      status: batchStatus,
      createdAt: batch.createdAt,
      statistics,
      signatureRequests: requestSummaries,
      hiddenCount: signatureRequests.length - shown.length,
    };
  }
}
