import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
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
    const { batchId, organizationId } = params;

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
      throw new NotFoundException('Lote de assinaturas não encontrado');
    }

    // Fetch all signature requests for this batch
    const signatureRequests = await this.signatureRequestModel.findAll({
      where: { batchId },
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

    // Build summary for each signature request
    const requestSummaries: SignatureRequestSummary[] = signatureRequests.map(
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
    };
  }
}
