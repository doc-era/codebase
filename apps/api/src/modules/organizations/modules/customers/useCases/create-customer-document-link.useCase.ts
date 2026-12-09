import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../database/models/document.model';
import CustomerDocument from '../../../../../database/models/customer-document.model';
import { AuditService } from '../../../../audit/audit.service';
import { AuditAction } from '../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../database/enums/audit-resource-type.enum';
import { CustomerDocumentLinkedPublisher } from '../events/customer-document-linked.publisher';

type Params = {
  organizationId: string;
  customerId: string;
  documentId: string;
  userId: string;
  memberId: string;
};

type Response = CustomerDocument;

/**
 * Writes the client ↔ document link, its audit entry and the
 * `customer.document.linked` event. Returns the existing link when there is
 * one (no audit/event then).
 *
 * No access checks: callers must have checked that the customer and the
 * document belong to the organization and that the user may use the document.
 * It is separate from LinkDocumentToCustomerUseCase so it can run in the same
 * transaction that created the document.
 */
@Injectable()
export class CreateCustomerDocumentLinkUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(CustomerDocument)
    private readonly customerDocumentModel: typeof CustomerDocument,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly customerDocumentLinkedPublisher: CustomerDocumentLinkedPublisher,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { organizationId, customerId, documentId, userId, memberId } = params;

    const existingLink = await this.customerDocumentModel.findOne({
      where: { customerId, documentId },
      transaction,
    });

    if (existingLink) {
      return existingLink;
    }

    const link = await this.customerDocumentModel.create(
      {
        customerId,
        documentId,
        linkedByMemberId: memberId,
      },
      { transaction },
    );

    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId },
      transaction,
    });

    await this.auditService.log(
      {
        organizationId,
        userId,
        memberId,
        action: AuditAction.LINK,
        resourceType: AuditResourceType.CUSTOMER,
        resourceId: customerId,
        metadata: {
          details: {
            documentId,
            documentName: document?.name,
          },
        },
      },
      transaction,
    );

    await this.customerDocumentLinkedPublisher.execute(
      {
        customerId,
        documentId,
        organizationId,
        linkedByUserId: userId,
        linkedByMemberId: memberId,
      },
      transaction,
    );

    return link;
  }
}
