import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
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
export class ListSignatureRequestsUseCase implements IUseCase<Params, Response> {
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
      status,
      documentId,
      page = 1,
      limit = 20,
    } = params;

    const where: any = { organizationId };

    if (status) {
      where.status = status;
    }

    if (documentId) {
      where.documentId = documentId;
    }

    const offset = (page - 1) * limit;

    const { rows: requests, count: total } =
      await this.signatureRequestModel.findAndCountAll({
        where,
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
        limit,
        offset,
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

