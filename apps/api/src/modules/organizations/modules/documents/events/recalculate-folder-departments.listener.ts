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

    // Emit events for all child documents
    const documentPromises = childDocuments.map((doc) =>
      this.recalculateDocumentPublisher.execute({
        documentId: doc.id,
        organizationId,
      }),
    );

    // Emit events for all child folders (with propagate=true)
    const folderPromises = childFolders.map((folder) =>
      this.recalculateFolderPublisher.execute({
        folderId: folder.id,
        organizationId,
        propagateToChildren: true, // Cascade to next level
      }),
    );

    // Wait for all events to be emitted
    await Promise.all([...documentPromises, ...folderPromises]);

    this.logger.debug(
      `Successfully emitted ${childDocuments.length + childFolders.length} propagation events for folder ${folderId}`,
    );
  }
}
