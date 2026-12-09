import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Organization from '../../../../../database/models/organization.model';
import Document from '../../../../../database/models/document.model';
import DocumentVersion from '../../../../../database/models/document-version.model';
import SignatureRequest from '../../../../../database/models/signature-request.model';

type Params = {
  organizationId: string;
  page?: number;
  limit?: number;
};

type PurgedSignatureRequest = {
  id: string;
  documentVersionId: string;
  status: string;
  createdAt: Date;
};

type PurgedDocument = {
  id: string;
  name: string;
  folderId: string | null;
  deletedAt: Date | null;
  purgedAt: Date;
  purgedByUserId: string | null;
  versions: { id: string; versionNumber: number }[];
  signatureRequests: PurgedSignatureRequest[];
};

type PurgedVersion = {
  id: string;
  versionNumber: number;
  documentId: string;
  documentName: string;
  purgedAt: Date;
  purgedByUserId: string | null;
  signatureRequests: PurgedSignatureRequest[];
};

type Response = {
  /** Purged documents, newest purge first. */
  documents: PurgedDocument[];
  /** Old versions purged on their own, from documents that are not purged. */
  versions: PurgedVersion[];
  pagination: { page: number; limit: number; total: number };
};

/**
 * Back office: what an organization purged from its trash but was kept
 * because it had been sent for signature (see PermanentDeleteUseCase).
 */
@Injectable()
export class ListPurgedDocumentsUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    @InjectModel(SignatureRequest)
    private readonly signatureRequestModel: typeof SignatureRequest,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { organizationId, page = 1, limit = 20 } = params;

    const organization = await this.organizationModel.findByPk(organizationId, {
      attributes: ['id'],
      transaction,
    });
    if (!organization) {
      throw new NotFoundException('Organização não encontrada');
    }

    const { rows: documents, count: total } = await this.documentModel
      .scope('purged')
      .findAndCountAll({
        where: { organizationId },
        order: [
          ['purgedAt', 'DESC'],
          ['id', 'ASC'],
        ],
        limit,
        offset: (page - 1) * limit,
        transaction,
      });

    const versions = await this.versionModel.scope('purged').findAll({
      include: [
        {
          model: Document.unscoped(),
          as: 'document',
          required: true,
          attributes: ['id', 'name'],
          where: { organizationId, purgedAt: null },
        },
      ],
      order: [
        ['purgedAt', 'DESC'],
        ['id', 'ASC'],
      ],
      transaction,
    });

    const documentVersions = documents.length
      ? await this.versionModel.unscoped().findAll({
          where: { documentId: documents.map((d) => d.id) },
          attributes: ['id', 'documentId', 'versionNumber'],
          order: [['versionNumber', 'ASC']],
          transaction,
        })
      : [];

    const requests = await this.signatureRequestModel.findAll({
      where: {
        organizationId,
        [Op.or]: [
          { documentId: documents.map((d) => d.id) },
          { documentVersionId: versions.map((v) => v.id) },
        ],
      },
      attributes: [
        'id',
        'documentId',
        'documentVersionId',
        'status',
        'createdAt',
      ],
      order: [
        ['createdAt', 'ASC'],
        ['id', 'ASC'],
      ],
      transaction,
    });
    const summary = (r: SignatureRequest): PurgedSignatureRequest => ({
      id: r.id,
      documentVersionId: r.documentVersionId,
      status: r.status,
      createdAt: r.createdAt,
    });

    return {
      documents: documents.map((d) => ({
        id: d.id,
        name: d.name,
        folderId: d.folderId,
        deletedAt: d.deletedAt,
        purgedAt: d.purgedAt!,
        purgedByUserId: d.purgedByUserId,
        versions: documentVersions
          .filter((v) => v.documentId === d.id)
          .map((v) => ({ id: v.id, versionNumber: v.versionNumber })),
        signatureRequests: requests
          .filter((r) => r.documentId === d.id)
          .map(summary),
      })),
      versions: versions.map((v) => ({
        id: v.id,
        versionNumber: v.versionNumber,
        documentId: v.documentId,
        documentName: v.document.name,
        purgedAt: v.purgedAt!,
        purgedByUserId: v.purgedByUserId,
        signatureRequests: requests
          .filter((r) => r.documentVersionId === v.id)
          .map(summary),
      })),
      pagination: { page, limit, total },
    };
  }
}
