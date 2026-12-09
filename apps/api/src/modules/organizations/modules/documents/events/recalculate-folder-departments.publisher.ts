import { Transaction } from 'sequelize';
import { Injectable } from '@nestjs/common';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { PublishEventMessageUseCase } from '../../../../events/useCases/publish.useCase';
import { FOLDER_EXCHANGE } from '../../../../events/exchanges';

export interface RecalculateFolderDepartmentsParams {
  folderId: string;
  organizationId: string;
  propagateToChildren: boolean;
}

type Response = void;

/**
 * Publisher for folder.departments.recalculate event
 *
 * Emits an event to trigger async recalculation of resolved department IDs
 * for a specific folder via RabbitMQ.
 *
 * If propagateToChildren is true, the listener will also emit events for all
 * child folders and documents recursively.
 */
@Injectable()
export class RecalculateFolderDepartmentsPublisher
  implements IUseCase<RecalculateFolderDepartmentsParams, Response>
{
  constructor(
    private readonly publishEventMessageUseCase: PublishEventMessageUseCase<RecalculateFolderDepartmentsParams>,
  ) {}

  public async execute(
    params: RecalculateFolderDepartmentsParams,
    transaction?: Transaction,
  ): Promise<Response> {
    await this.publishEventMessageUseCase.execute(
      {
        exchange: FOLDER_EXCHANGE,
        routingKey: 'folder.departments.recalculate',
        message: params,
      },
      transaction,
    );
  }
}
