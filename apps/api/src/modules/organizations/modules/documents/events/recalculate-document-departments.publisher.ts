import { Transaction } from 'sequelize';
import { Injectable } from '@nestjs/common';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';

export interface RecalculateDocumentDepartmentsParams {
  documentId: string;
  organizationId: string;
}

type Response = void;

/**
 * Publisher for document.departments.recalculate event
 *
 * Emits an event to trigger async recalculation of resolved department IDs
 * for a specific document via RabbitMQ.
 */
@Injectable()
export class RecalculateDocumentDepartmentsPublisher
  implements IUseCase<RecalculateDocumentDepartmentsParams, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<RecalculateDocumentDepartmentsParams>,
  ) {}

  public async execute(
    params: RecalculateDocumentDepartmentsParams,
    transaction?: Transaction,
  ): Promise<Response> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: DOCUMENT_EXCHANGE,
        routingKey: 'document.departments.recalculate',
        message: params,
      },
      transaction,
    );
  }
}
