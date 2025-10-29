import { Nack, RabbitSubscribe } from '@golevelup/nestjs-rabbitmq';
import { Injectable } from '@nestjs/common';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';
import { DocumentVersionCreatedPublisherParams } from '../../documents/events/documentVersionCreated.publisher';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';

type Response = Nack | undefined | void;

@Injectable()
export class DocumentVersionCreatedListener
  implements IUseCase<DocumentVersionCreatedPublisherParams, Response>
{
  constructor(private readonly sequelize: Sequelize) {}

  @RabbitSubscribe({
    exchange: DOCUMENT_EXCHANGE,
    routingKey: 'document.version.created',
    queue: 'document.version.created.approval_workflows',
  })
  public async execute(
    params: DocumentVersionCreatedPublisherParams,
  ): Promise<Response> {
    return this.sequelize.transaction(async (transaction) => {
      return this.checkAndInitiateApproval(params, transaction);
    });
  }

  private async checkAndInitiateApproval(
    _params: DocumentVersionCreatedPublisherParams,
    _transaction: Transaction,
  ): Promise<Response> {
    // This event doesn't have userId, so we skip auto-initiation for version uploads
    // Auto-initiation only happens on document.created
    // If needed in the future, add userId to DocumentVersionCreatedPublisherParams
    return;
  }
}
