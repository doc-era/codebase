import { Injectable } from '@nestjs/common';
import { RabbitSubscribe } from '@golevelup/nestjs-rabbitmq';
import { DOCUMENT_EXCHANGE } from '../../events/exchanges';
import { AuditService } from '../audit.service';
import { InjectModel } from '@nestjs/sequelize';
import DocumentVersion from '../../../database/models/document-version.model';
import { OrganizationMember } from '../../../database/models/organization-member.model';
import { AuditAction } from '../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../database/enums/audit-resource-type.enum';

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
  constructor(
    private readonly auditService: AuditService,
    @InjectModel(DocumentVersion)
    private readonly documentVersionModel: typeof DocumentVersion,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
  ) {}

  @RabbitSubscribe({
    exchange: DOCUMENT_EXCHANGE,
    routingKey: 'document.version.created',
    queue: 'document.version.created.audit',
  })
  public async handle(event: DocumentVersionCreatedEvent): Promise<void> {
    // Find the document version to get the uploader's user ID
    const version = await this.documentVersionModel.findByPk(
      event.documentVersionId,
    );

    let memberId: string | null = null;
    let userId: string | null = null;

    if (version?.uploadedByUserId) {
      userId = version.uploadedByUserId;
      // Find the member ID for this user in the organization
      const member = await this.organizationMemberModel.findOne({
        where: {
          organizationId: event.organizationId,
          userId: version.uploadedByUserId,
        },
      });
      memberId = member?.id || null;
    }

    await this.auditService.log({
      organizationId: event.organizationId,
      userId,
      memberId,
      action: AuditAction.CREATE,
      resourceType: AuditResourceType.DOCUMENT,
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
