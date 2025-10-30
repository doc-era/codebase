import { Injectable } from '@nestjs/common';
import { RabbitSubscribe } from '@golevelup/nestjs-rabbitmq';
import { DOCUMENT_EXCHANGE } from '../../events/exchanges';
import { AuditService } from '../audit.service';

export type DocumentVersionCreatedEvent = {
  documentVersionId: string;
  storageFileId: string;
  organizationId: string;
  mimeType: string;
};

/**
 * Audit listener for document.version.created events
 * Creates audit log entries when document versions are uploaded
 */
@Injectable()
export class DocumentVersionCreatedAuditListener {
  constructor(private readonly auditService: AuditService) {}

  @RabbitSubscribe({
    exchange: DOCUMENT_EXCHANGE,
    routingKey: 'document.version.created',
    queue: 'document.version.created.audit',
  })
  public async handle(event: DocumentVersionCreatedEvent): Promise<void> {
    await this.auditService.log({
      organizationId: event.organizationId,
      action: 'create',
      resourceType: 'document',
      resourceId: event.documentVersionId,
      metadata: {
        details: {
          storageFileId: event.storageFileId,
          mimeType: event.mimeType,
        },
      },
      isSystemAction: false,
    });
  }
}
