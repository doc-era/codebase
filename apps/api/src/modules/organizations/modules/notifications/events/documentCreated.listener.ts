import { Nack } from '@golevelup/nestjs-rabbitmq';
import { DoceraSubscribe } from '../../../../events/docera-subscribe.decorator';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { DocumentCreatedPublisherParams } from '../../documents/events/documentCreated.publisher';
import { SendDocumentNotificationsUseCase } from '../../documents/useCases/send-document-notifications.useCase';
import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import Document from '../../../../../database/models/document.model';

type Response = Nack | undefined | void;

@Injectable()
export class DocumentCreatedListener
  implements IUseCase<DocumentCreatedPublisherParams, Response>
{
  private readonly logger = new Logger(DocumentCreatedListener.name);

  constructor(
    private readonly sequelize: Sequelize,
    private readonly sendDocumentNotificationsUseCase: SendDocumentNotificationsUseCase,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
  ) {}

  @DoceraSubscribe({
    exchange: DOCUMENT_EXCHANGE,
    routingKey: 'document.created',
    queue: 'document.created',
  })
  public async execute(
    params: DocumentCreatedPublisherParams,
  ): Promise<Response> {
    return this.sequelize.transaction(async (transaction) => {
      return this.notifyDocumentCreation(params, transaction);
    });
  }

  private async notifyDocumentCreation(
    params: DocumentCreatedPublisherParams,
    transaction: Transaction,
  ): Promise<Response> {
    const { documentId, organizationId, createdByUserId } = params;

    // A client sent it through the portal: the document request flow
    // notifies the members who handle portal sharing instead.
    if (!createdByUserId) {
      return;
    }

    // Deleted (or moved to the trash) before the message was consumed:
    // nobody should be told about it. Ack instead of retrying into the DLQ.
    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId },
      attributes: ['id', 'deletedAt'],
      transaction,
    });
    if (!document || document.deletedAt) {
      this.logger.warn(
        `Document ${documentId} is gone or in the trash; skipping upload notifications`,
      );
      return;
    }

    const createdByMember = await this.memberModel.findOne({
      where: {
        userId: createdByUserId,
        organizationId,
      },
      transaction,
    });

    await this.sendDocumentNotificationsUseCase.execute(
      {
        documentId,
        organizationId,
        // The uploader may have left the organization since; still notify
        // the others instead of failing the message.
        createdByMemberId: createdByMember?.id,
      },
      transaction,
    );
  }
}
