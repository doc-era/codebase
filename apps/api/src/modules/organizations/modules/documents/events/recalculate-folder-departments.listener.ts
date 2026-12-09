import { Injectable, Logger } from '@nestjs/common';
import { DoceraSubscribe } from '../../../../events/docera-subscribe.decorator';
import { Sequelize } from 'sequelize-typescript';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { FOLDER_EXCHANGE } from '../../../../events/exchanges';
import {
  RecalculateFolderDepartmentsParams,
  RecalculateFolderDepartmentsPublisher,
} from './recalculate-folder-departments.publisher';
import { ResolveDepartmentIdsUseCase } from '../useCases/resolve-department-ids.useCase';
import { RecalculateDocumentDepartmentsPublisher } from './recalculate-document-departments.publisher';
import { Document } from '../../../../../database/models/document.model';
import { DocumentFolder } from '../../../../../database/models/document-folder.model';

type Response = void;

/**
 * Listener for folder.departments.recalculate event
 *
 * Processes async recalculation of resolved department IDs for a specific folder.
 *
 * If propagateToChildren is true, it will:
 * 1. Recalculate the folder itself
 * 2. Emit events for all direct child documents
 * 3. Emit events for all direct child folders (with propagate=true)
 *
 * This creates a cascade effect where each level triggers the next level.
 */
@Injectable()
export class RecalculateFolderDepartmentsListener
  implements IUseCase<RecalculateFolderDepartmentsParams, Response>
{
  private readonly logger = new Logger(
    RecalculateFolderDepartmentsListener.name,
  );

  constructor(
    private readonly sequelize: Sequelize,
    private readonly resolveDepartmentIdsUseCase: ResolveDepartmentIdsUseCase,
    private readonly recalculateDocumentPublisher: RecalculateDocumentDepartmentsPublisher,
    private readonly recalculateFolderPublisher: RecalculateFolderDepartmentsPublisher,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
  ) {}

  @DoceraSubscribe({
    exchange: FOLDER_EXCHANGE,
    routingKey: 'folder.departments.recalculate',
    queue: 'folder.departments.recalculate',
  })
  public async execute(
    params: RecalculateFolderDepartmentsParams,
  ): Promise<Response> {
    const { folderId, organizationId, propagateToChildren } = params;

    this.logger.debug(
      `Recalculating resolved department IDs for folder ${folderId} in organization ${organizationId}. Propagate: ${propagateToChildren}`,
    );

    // Permanently deleted before the message was consumed: nothing to
    // recalculate. Ack instead of retrying into the DLQ.
    const exists = await this.folderModel.count({
      where: { id: folderId, organizationId },
    });
    if (!exists) {
      this.logger.warn(
        `Folder ${folderId} no longer exists; skipping department recalculation`,
      );
      return;
    }

    try {
      // Step 1: Recalculate the folder itself within transaction
      await this.sequelize.transaction(async (transaction) => {
        const resolvedIds =
          await this.resolveDepartmentIdsUseCase.resolveForFolder({
            folderId,
            transaction,
          });

        this.logger.debug(
          `Successfully recalculated resolved department IDs for folder ${folderId}. Resolved IDs: [${resolvedIds.join(', ')}]`,
        );
      });

      // Step 2: If propagate is enabled, emit events for all children
      if (propagateToChildren) {
        await this.propagateToChildrenAsync(folderId, organizationId);
      }
    } catch (error) {
      this.logger.error(
        `Failed to recalculate resolved department IDs for folder ${folderId}`,
        error.stack,
      );
      throw error; // Rethrow to trigger RabbitMQ retry
    }
  }

  /**
   * Emit events for all direct children (documents and folders)
   * This is done outside the transaction to avoid blocking
   */
  private async propagateToChildrenAsync(
    folderId: string,
    organizationId: string,
  ): Promise<void> {
    this.logger.debug(`Propagating to children of folder ${folderId}`);

    // Find all direct child documents
    const childDocuments = await this.documentModel.findAll({
      where: {
        folderId,
        deletedAt: null,
      },
      attributes: ['id'],
    });

    // Find all direct child folders
    const childFolders = await this.folderModel.findAll({
      where: {
        parentFolderId: folderId,
        deletedAt: null,
      },
      attributes: ['id'],
    });

    this.logger.debug(
      `Found ${childDocuments.length} documents and ${childFolders.length} folders to propagate`,
    );

    // One transaction for the whole fan-out: the outbox rows for every child
    // are stored together (then published after commit), so a failure here
    // never leaves the subtree half-propagated.
    await this.sequelize.transaction(async (transaction) => {
      for (const doc of childDocuments) {
        await this.recalculateDocumentPublisher.execute(
          { documentId: doc.id, organizationId },
          transaction,
        );
      }
      for (const folder of childFolders) {
        await this.recalculateFolderPublisher.execute(
          {
            folderId: folder.id,
            organizationId,
            propagateToChildren: true, // Cascade to next level
          },
          transaction,
        );
      }
    });

    this.logger.debug(
      `Successfully emitted ${childDocuments.length + childFolders.length} propagation events for folder ${folderId}`,
    );
  }
}
