import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../database/models/customer.model';
import CustomerDocument from '../../../../../../database/models/customer-document.model';
import CustomerSettings from '../../../../../../database/models/customer-settings.model';
import Document from '../../../../../../database/models/document.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import { AuditService } from '../../../../../audit/audit.service';
import { AuditAction } from '../../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../../database/enums/audit-resource-type.enum';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { CheckDocumentAccessUseCase } from '../../../documents/useCases/check-document-access.useCase';
import {
  assertPortalEnabled,
  findLatestVersionId,
  PortalSharedDocumentResponse,
} from './portal-document-sharing';

type Params = {
  organizationId: string;
  customerId: string;
  documentId: string;
  userId: string;
};

/** Moves the version the client sees to the document's current latest. */
@Injectable()
export class UpdateSharedDocumentVersionUseCase
  implements IUseCase<Params, PortalSharedDocumentResponse>
{
  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerDocument)
    private readonly customerDocumentModel: typeof CustomerDocument,
    @InjectModel(CustomerSettings)
    private readonly settingsModel: typeof CustomerSettings,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    private readonly checkDocumentAccessUseCase: CheckDocumentAccessUseCase,
  ) {}

  public async execute(params: Params): Promise<PortalSharedDocumentResponse> {
    const { organizationId, customerId, documentId, userId } = params;

    return this.sequelize.transaction(async (transaction) => {
      const memberId = await this.getCurrentMemberUseCase.execute(
        { userId, organizationId },
        transaction,
      );

      const customer = await this.customerModel.findOne({
        where: { id: customerId, organizationId },
        attributes: ['id'],
        transaction,
      });
      if (!customer) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.customers.notFound',
        );
      }

      await assertPortalEnabled(
        this.settingsModel,
        organizationId,
        transaction,
      );

      const document = await this.documentModel.findOne({
        where: { id: documentId, organizationId },
        attributes: ['id', 'name'],
        transaction,
      });
      const link = document
        ? await this.customerDocumentModel.findOne({
            where: { customerId, documentId },
            transaction,
          })
        : null;
      if (!document || !link) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.documents.notFound',
        );
      }
      // Same department ACL as linking: a member who cannot see the document
      // cannot share it either (same 404, so its existence is not revealed)
      const access = await this.checkDocumentAccessUseCase.execute(
        { organizationId, documentId, userId },
        transaction,
      );
      if (!access.hasAccess) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.documents.notFound',
        );
      }
      if (!link.visibleInPortal) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.customers.notSharedInPortal',
        );
      }

      const versionId = await findLatestVersionId(
        this.versionModel,
        documentId,
        transaction,
      );
      await link.update(
        // A newer version replaces the signed copy the client was seeing
        { portalVersionId: versionId, portalSignedVersionId: null },
        { transaction },
      );

      await this.auditService.log(
        {
          organizationId,
          userId,
          memberId,
          action: AuditAction.EDIT,
          resourceType: AuditResourceType.CUSTOMER,
          resourceId: customerId,
          metadata: {
            details: {
              portalShare: 'version_updated',
              documentId,
              documentName: document.name,
              versionId,
            },
          },
        },
        transaction,
      );

      return {
        id: link.id,
        customerId,
        documentId,
        visibleInPortal: true,
        portalVersionId: versionId,
        sharedAt: link.sharedAt,
      };
    });
  }
}
