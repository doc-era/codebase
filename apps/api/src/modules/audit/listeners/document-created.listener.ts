import { Injectable } from '@nestjs/common';
import { RabbitSubscribe } from '@golevelup/nestjs-rabbitmq';
import { DOCUMENT_EXCHANGE } from '../../events/exchanges';
import { AuditService } from '../audit.service';

export type DocumentCreatedEvent = {
  documentId: string;
  organizationId: string;
  createdByUserId: string;
};

/**
 * Audit listener for document.created events
 * Creates audit log entries when documents are created
 */
@Injectable()
export class DocumentCreatedAuditListener {
  constructor(private readonly auditService: AuditService) {}

  @RabbitSubscribe({
    exchange: DOCUMENT_EXCHANGE,
    routingKey: 'document.created',
    queue: 'document.created.audit',
  })
  public async handle(event: DocumentCreatedEvent): Promise<void> {
    await this.auditService.log({
      organizationId: event.organizationId,
      userId: event.createdByUserId,
      action: 'create',
      resourceType: 'document',
      resourceId: event.documentId,
      isSystemAction: false,
    });
  }
}
