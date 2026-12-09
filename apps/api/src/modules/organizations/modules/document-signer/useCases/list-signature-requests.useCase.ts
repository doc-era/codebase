import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, QueryTypes, Transaction } from 'sequelize';
import { visibleDocumentIds } from '../../../../../shared/utils/document-visibility.loader';
import {
  PURGED_DOCUMENT_IDS_SQL,
  PURGED_VERSION_IDS_SQL,
} from '../../../../../shared/utils/purged-documents';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import {
  SignatureRequest,
  SignatureRequestStatus,
} from '../../../../../database/models/signature-request.model';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import Document from '../../../../../database/models/document.model';
import DocumentVersion from '../../../../../database/models/document-version.model';
import User from '../../../../../database/models/user.model';

type Params = {
  organizationId: string;
  /**
   * Only requests this user may see: for documents they can see (departments),
   * or that they sent or were asked to sign.
   */
  userId: string;
  status?: SignatureRequestStatus;
  documentId?: string;
  page?: number;
  limit?: number;
};

type Response = {
  data: Array<{
    id: string;
    documentId: string;
    documentVersionId: string;
    document: {
      id: string;
      name: string;
    };
    version: {
      id: string;
      versionNumber: number;
    };
    requestedBy: {
      id: string;
      email: string;
      firstName: string;
      lastName: string;
    };
    status: SignatureRequestStatus;
    flowType: string;
    message: string | null;
    signers: Array<{
      id: string;
      userId: string | null;
      email: string;
      name: string;
      isExternal: boolean;
      order: number;
      status: string;
      signedAt: Date | null;
      declinedAt: Date | null;
      declineReason: string | null;
    }>;
    signersCount: number;
    signedCount: number;
    pendingCount: number;
    createdAt: Date;
    updatedAt: Date;
    completedAt: Date | null;
  }>;
  total: number;
  page: number;
  limit: number;
};

@Injectable()
export class ListSignatureRequestsUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(ListSignatureRequestsUseCase.name);

  constructor(
    @InjectModel(SignatureRequest)
    private readonly signatureRequestModel: typeof SignatureRequest,
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const {
      organizationId,
      userId,
      status,
      documentId,
      page = 1,
      limit = 20,
    } = params;

    // 1. Every candidate, newest first (ids only).
    const candidates = await this.sequelize.query<{
      id: string;
      document_id: string;
      mine: boolean;
    }>(
      `SELECT r.id, r.document_id,
              (r.requested_by_user_id = :userId OR EXISTS (
                 SELECT 1 FROM signature_request_signers s
                  WHERE s.signature_request_id = r.id AND s.user_id = :userId)) AS mine
         FROM signature_requests r
        WHERE r.organization_id = :organizationId
          AND r.document_id NOT IN ${PURGED_DOCUMENT_IDS_SQL}
          AND r.document_version_id NOT IN ${PURGED_VERSION_IDS_SQL}
          ${status ? 'AND r.status = :status' : ''}
          ${documentId ? 'AND r.document_id = :documentId' : ''}
        ORDER BY r.created_at DESC`,
      {
        replacements: { organizationId, userId, status, documentId },
        type: QueryTypes.SELECT,
        transaction,
      },
    );

    // 2. Keep what the user may see.
    const visibleDocs = await visibleDocumentIds(
      this.sequelize,
      organizationId,
      userId,
      candidates.filter((c) => !c.mine).map((c) => c.document_id),
    );
    const allowed = candidates.filter(
      (c) => c.mine || visibleDocs.has(c.document_id),
    );
    const total = allowed.length;
    const pageIds = allowed
      .slice((page - 1) * limit, page * limit)
      .map((c) => c.id);

    // 3. Load the page.
    const requests = !pageIds.length
      ? []
      : await this.signatureRequestModel.findAll({
          where: { id: { [Op.in]: pageIds } },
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
              model: User,
              as: 'requestedBy',
              attributes: ['id', 'email', 'firstName', 'lastName'],
            },
            {
              model: SignatureRequestSigner,
              as: 'signers',
              attributes: [
                'id',
                'userId',
                'email',
                'name',
                'isExternal',
                'order',
                'status',
                'signedAt',
                'declinedAt',
                'declineReason',
              ],
            },
          ],
          order: [['createdAt', 'DESC']],
          transaction,
        });

    const data = requests.map((request) => {
      const signers = request.signers || [];
      const signedCount = signers.filter((s) => s.status === 'signed').length;
      const pendingCount = signers.filter((s) => s.status === 'pending').length;

      return {
        id: request.id,
        documentId: request.documentId,
        documentVersionId: request.documentVersionId,
        document: {
          id: request.document!.id,
          name: request.document!.name,
        },
        version: {
          id: request.documentVersion!.id,
          versionNumber: request.documentVersion!.versionNumber,
        },
        requestedBy: {
          id: request.requestedBy!.id,
          email: request.requestedBy!.email,
          firstName: request.requestedBy!.firstName,
          lastName: request.requestedBy!.lastName,
        },
        status: request.status,
        flowType: request.flowType,
        message: request.message,
        signers: signers.map((signer) => ({
          id: signer.id,
          userId: signer.userId,
          email: signer.email,
          name: signer.name,
          isExternal: signer.isExternal,
          order: signer.order,
          status: signer.status,
          signedAt: signer.signedAt,
          declinedAt: signer.declinedAt,
          declineReason: signer.declineReason,
        })),
        signersCount: signers.length,
        signedCount,
        pendingCount,
        createdAt: request.createdAt,
        updatedAt: request.updatedAt,
        completedAt: request.completedAt,
      };
    });

    return {
      data,
      total,
      page,
      limit,
    };
  }
}
