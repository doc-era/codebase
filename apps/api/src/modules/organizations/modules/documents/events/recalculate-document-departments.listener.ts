import { Injectable, Logger } from '@nestjs/common';
import { DoceraSubscribe } from '../../../../events/docera-subscribe.decorator';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';
import { RecalculateDocumentDepartmentsParams } from './recalculate-document-departments.publisher';
import { ResolveDepartmentIdsUseCase } from '../useCases/resolve-department-ids.useCase';

type Response = void;

/**
 * Listener for document.departments.recalculate event
 *
 * Processes async recalculation of resolved department IDs for a specific document.
 * Uses transaction to ensure data consistency.
 */
@Injectable()
export class RecalculateDocumentDepartmentsListener
  implements IUseCase<RecalculateDocumentDepartmentsParams, Response>
{
  private readonly logger = new Logger(
    RecalculateDocumentDepartmentsListener.name,
  );

  constructor(
    private readonly sequelize: Sequelize,
    private readonly resolveDepartmentIdsUseCase: ResolveDepartmentIdsUseCase,
  ) {}

  @DoceraSubscribe({
    exchange: DOCUMENT_EXCHANGE,
    routingKey: 'document.departments.recalculate',
    queue: 'document.departments.recalculate',
  })
  public async execute(
    params: RecalculateDocumentDepartmentsParams,
  ): Promise<Response> {
    const { documentId, organizationId } = params;

    this.logger.debug(
      `Recalculating resolved department IDs for document ${documentId} in organization ${organizationId}`,
    );

    try {
      await this.sequelize.transaction(async (transaction) => {
        const resolvedIds =
          await this.resolveDepartmentIdsUseCase.resolveForDocument({
            documentId,
            transaction,
          });

        this.logger.debug(
          `Successfully recalculated resolved department IDs for document ${documentId}. Resolved IDs: [${resolvedIds.join(', ')}]`,
        );
      });
    } catch (error) {
      this.logger.error(
        `Failed to recalculate resolved department IDs for document ${documentId}`,
        error.stack,
      );
      throw error; // Rethrow to trigger RabbitMQ retry
    }
  }
}
