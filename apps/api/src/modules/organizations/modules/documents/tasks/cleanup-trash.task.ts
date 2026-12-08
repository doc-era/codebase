import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import Document from '../../../../../database/models/document.model';
import DocumentFolder from '../../../../../database/models/document-folder.model';
import DocumentVersion from '../../../../../database/models/document-version.model';
import { PermanentDeleteUseCase } from '../useCases/trash/permanent-delete.useCase';
import { AuditService } from '../../../../audit/audit.service';
import { AuditAction } from '../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../database/enums/audit-resource-type.enum';

@Injectable()
export class CleanupTrashTask {
  private readonly logger = new Logger(CleanupTrashTask.name);

  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    private readonly permanentDeleteUseCase: PermanentDeleteUseCase,
    private readonly auditService: AuditService,
  ) {}

  /** Each item the cleanup removes is recorded as a system action. */
  private recordDeletion(
    organizationId: string,
    itemType: 'document' | 'folder' | 'version',
    itemId: string,
    name: string,
    deletedAt: Date,
  ) {
    return this.auditService.log({
      organizationId,
      action: AuditAction.PERMANENT_DELETE,
      resourceType: AuditResourceType.TRASH,
      resourceId: itemId,
      resourceName: name,
      actor: { type: 'system', name: 'Limpeza automática da lixeira' },
      isSystemAction: true,
      metadata: {
        reason: 'Mais de 30 dias na lixeira',
        details: { itemType, deletedAt },
      },
    });
  }

  // NOTE: Cron decorator removed - now triggered via EventBridge + RabbitMQ
  // See ScheduledJobsModule for the new implementation
  // @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async handleCron() {
    this.logger.log('Starting trash cleanup task');

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Find documents deleted more than 30 days ago
    const expiredDocuments = await this.documentModel
      .scope('onlyDeleted')
      .findAll({
        where: { deletedAt: { [Op.lte]: thirtyDaysAgo } },
      });

    // Find folders deleted more than 30 days ago
    const expiredFolders = await this.folderModel.scope('onlyDeleted').findAll({
      where: { deletedAt: { [Op.lte]: thirtyDaysAgo } },
    });

    // Find versions deleted more than 30 days ago (whose document is active)
    const expiredVersions = await this.versionModel
      .scope('onlyDeleted')
      .findAll({
        where: { deletedAt: { [Op.lte]: thirtyDaysAgo } },
        include: [
          {
            model: Document,
            as: 'document',
            where: { deletedAt: null },
            required: true,
          },
        ],
      });

    this.logger.debug(
      `Found ${expiredDocuments.length} expired documents, ` +
        `${expiredFolders.length} expired folders, ` +
        `${expiredVersions.length} expired versions`,
    );

    // Permanently delete expired items
    for (const document of expiredDocuments) {
      try {
        await this.permanentDeleteUseCase.execute({
          itemId: document.id,
          itemType: 'document',
          organizationId: document.organizationId,
        });
        await this.recordDeletion(
          document.organizationId,
          'document',
          document.id,
          document.name,
          document.deletedAt,
        );
      } catch (error) {
        this.logger.error(
          `Failed to permanently delete document ${document.id}: ${error.message}`,
        );
      }
    }

    for (const folder of expiredFolders) {
      try {
        await this.permanentDeleteUseCase.execute({
          itemId: folder.id,
          itemType: 'folder',
          organizationId: folder.organizationId,
        });
        await this.recordDeletion(
          folder.organizationId,
          'folder',
          folder.id,
          folder.name,
          folder.deletedAt,
        );
      } catch (error) {
        this.logger.error(
          `Failed to permanently delete folder ${folder.id}: ${error.message}`,
        );
      }
    }

    for (const version of expiredVersions) {
      try {
        await this.permanentDeleteUseCase.execute({
          itemId: version.id,
          itemType: 'version',
          organizationId: version.document.organizationId,
        });
        await this.recordDeletion(
          version.document.organizationId,
          'version',
          version.id,
          `Versão ${version.versionNumber} de ${version.document.name}`,
          version.deletedAt,
        );
      } catch (error) {
        this.logger.error(
          `Failed to permanently delete version ${version.id}: ${error.message}`,
        );
      }
    }

    this.logger.debug('Trash cleanup task completed');
  }
}
