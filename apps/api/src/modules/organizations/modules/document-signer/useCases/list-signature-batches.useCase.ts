import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { reachableSignatureRequest } from '../../../../../shared/utils/purged-documents';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { SignatureBatch } from '../../../../../database/models/signature-batch.model';
import {
  SignatureRequest,
  SignatureRequestStatus,
} from '../../../../../database/models/signature-request.model';
import User from '../../../../../database/models/user.model';

type BatchStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';

type Params = {
  organizationId: string;
  page?: number;
  limit?: number;
  status?: BatchStatus;
};

type BatchSummary = {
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
};

type Response = {
  batches: BatchSummary[];
  total: number;
  page: number;
  totalPages: number;
};

@Injectable()
export class ListSignatureBatchesUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(SignatureBatch)
    private readonly signatureBatchModel: typeof SignatureBatch,
    @InjectModel(SignatureRequest)
    private readonly signatureRequestModel: typeof SignatureRequest,
  ) {}

  private calculateBatchStatus(requests: SignatureRequest[]): BatchStatus {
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
    const { organizationId, page = 1, limit = 20, status } = params;

    const offset = (page - 1) * limit;

    // Fetch all batches (we'll filter by status after calculating)
    const { rows: batches } = await this.signatureBatchModel.findAndCountAll({
      where: { organizationId },
      include: [
        {
          model: User,
          as: 'createdBy',
          attributes: ['id', 'firstName', 'lastName', 'email'],
        },
        {
          model: SignatureRequest,
          as: 'signatureRequests',
          attributes: ['id', 'status'],
          // Purged documents/versions (kept as signing evidence) are gone for the org.
          where: reachableSignatureRequest(),
          required: false,
        },
      ],
      order: [['createdAt', 'DESC']],
      transaction,
    });

    // Build summary for each batch with calculated status
    const allBatchSummaries: BatchSummary[] = batches.map((batch) => {
      const requests = batch.signatureRequests || [];

      const statistics = {
        pending: requests.filter(
          (r) => r.status === SignatureRequestStatus.PENDING,
        ).length,
        inProgress: requests.filter(
          (r) => r.status === SignatureRequestStatus.IN_PROGRESS,
        ).length,
        completed: requests.filter(
          (r) => r.status === SignatureRequestStatus.COMPLETED,
        ).length,
        cancelled: requests.filter(
          (r) => r.status === SignatureRequestStatus.CANCELLED,
        ).length,
        expired: requests.filter(
          (r) => r.status === SignatureRequestStatus.EXPIRED,
        ).length,
      };

      const calculatedStatus = this.calculateBatchStatus(requests);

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
        status: calculatedStatus,
        createdAt: batch.createdAt,
        statistics,
      };
    });

    // Filter by status if provided
    const filteredBatches = status
      ? allBatchSummaries.filter((b) => b.status === status)
      : allBatchSummaries;

    // Apply pagination to filtered results
    const total = filteredBatches.length;
    const paginatedBatches = filteredBatches.slice(offset, offset + limit);

    return {
      batches: paginatedBatches,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }
}
