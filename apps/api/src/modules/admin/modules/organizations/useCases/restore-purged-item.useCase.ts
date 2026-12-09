import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../database/models/document.model';
import DocumentVersion from '../../../../../database/models/document-version.model';
import { AuditService } from '../../../../audit/audit.service';
import { AuditAction } from '../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../database/enums/audit-resource-type.enum';

type Params = {
  organizationId: string;
  itemType: 'document' | 'version';
  itemId: string;
  admin: { id: string; email?: string | null };
};

type Response = {
  itemType: 'document' | 'version';
  id: string;
  name: string;
  /** Back in the trash since now: the 30-day retention starts again. */
  deletedAt: Date;
};

const REASON = 'Restaurado para a lixeira pelo suporte';

/**
 * Back office: put a purged document (or old version) back into its
 * organization's trash. Not straight back to live: the organization decides
 * from the trash. deletedAt is reset to now, so the trash cleanup gives the
 * organization another 30 days instead of purging it again on the next run.
 * Signature requests cancelled by the purge stay cancelled.
 */
@Injectable()
export class RestorePurgedItemUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(RestorePurgedItemUseCase.name);

  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    private readonly auditService: AuditService,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const result =
      params.itemType === 'document'
        ? await this.restoreDocument(params, transaction)
        : await this.restoreVersion(params, transaction);

    await this.auditService.log(
      {
        organizationId: params.organizationId,
        action: AuditAction.RESTORE,
        resourceType:
          params.itemType === 'document'
            ? AuditResourceType.DOCUMENT
            : AuditResourceType.DOCUMENT_VERSION,
        resourceId: result.id,
        resourceName: result.name,
        actor: {
          type: 'admin',
          id: params.admin.id,
          email: params.admin.email ?? null,
        },
        metadata: {
          reason: REASON,
          details: { restoredTo: 'trash', purgedAt: result.purgedAt },
        },
      },
      transaction,
    );

    this.logger.log(
      `Admin ${params.admin.id} restored purged ${params.itemType} ${result.id} to the trash of organization ${params.organizationId}`,
    );
    return {
      itemType: params.itemType,
      id: result.id,
      name: result.name,
      deletedAt: result.deletedAt,
    };
  }

  private async restoreDocument(
    { organizationId, itemId }: Params,
    transaction: Transaction,
  ) {
    const document = await this.documentModel.scope('purged').findOne({
      where: { id: itemId, organizationId },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (!document) {
      throw new NotFoundException('Documento apagado não encontrado');
    }

    const purgedAt = document.purgedAt!;
    const deletedAt = new Date();
    await this.documentModel
      .unscoped()
      .update(
        { purgedAt: null, purgedByUserId: null, deletedAt },
        { where: { id: document.id }, transaction },
      );
    // Only the versions purged with it; older versions purged on their own
    // (another purgedAt) stay purged.
    await this.versionModel
      .unscoped()
      .update(
        { purgedAt: null, purgedByUserId: null },
        { where: { documentId: document.id, purgedAt }, transaction },
      );

    return { id: document.id, name: document.name, deletedAt, purgedAt };
  }

  private async restoreVersion(
    { organizationId, itemId }: Params,
    transaction: Transaction,
  ) {
    const version = await this.versionModel.scope('purged').findOne({
      where: { id: itemId },
      include: [
        {
          model: Document.unscoped(),
          as: 'document',
          required: true,
          where: { organizationId },
        },
      ],
      transaction,
    });
    if (!version) {
      throw new NotFoundException('Versão apagada não encontrada');
    }
    if (version.document.purgedAt) {
      throw new ConflictException(
        'O documento desta versão também foi apagado: restaure o documento',
      );
    }

    const purgedAt = version.purgedAt!;
    const deletedAt = new Date();
    await this.versionModel.unscoped().update(
      { purgedAt: null, purgedByUserId: null, deletedAt },
      {
        where: { id: version.id, purgedAt: { [Op.ne]: null } },
        transaction,
      },
    );

    return {
      id: version.id,
      name: `Versão ${version.versionNumber} de ${version.document.name}`,
      deletedAt,
      purgedAt,
    };
  }
}
