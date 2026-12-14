import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../database/models/customer.model';
import CustomerDocument from '../../../../../../database/models/customer-document.model';
import { AuditService } from '../../../../../audit/audit.service';
import { AuditAction } from '../../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../../database/enums/audit-resource-type.enum';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { PortalSharedDocumentResponse } from './portal-document-sharing';

type Params = {
  organizationId: string;
  customerId: string;
  documentId: string;
  userId: string;
};

/**
 * Stops sharing a document. Works even when the portal is disabled or the
 * document is in the trash, so it can always be cleaned up.
 */
@Injectable()
export class UnshareCustomerDocumentUseCase
  implements IUseCase<Params, PortalSharedDocumentResponse>
{
  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerDocument)
    private readonly customerDocumentModel: typeof CustomerDocument,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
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
      const link = customer
        ? await this.customerDocumentModel.findOne({
            where: { customerId, documentId },
            transaction,
          })
        : null;
      if (!customer || !link) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.documents.notFound',
        );
      }

      await link.update(
        {
          visibleInPortal: false,
          portalVersionId: null,
          portalSignedVersionId: null,
        },
        { transaction },
      );

      await this.auditService.log(
        {
          organizationId,
          userId,
          memberId,
          action: AuditAction.REMOVE,
          resourceType: AuditResourceType.CUSTOMER,
          resourceId: customerId,
          metadata: { details: { portalShare: 'unshared', documentId } },
        },
        transaction,
      );

      return {
        id: link.id,
        customerId,
        documentId,
        visibleInPortal: false,
        portalVersionId: null,
        sharedAt: link.sharedAt,
      };
    });
  }
}
