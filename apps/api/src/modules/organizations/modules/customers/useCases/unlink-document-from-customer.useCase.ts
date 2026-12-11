import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../database/models/customer.model';
import CustomerDocument from '../../../../../database/models/customer-document.model';
import { AuditService } from '../../../../audit/audit.service';
import { AuditAction } from '../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../database/enums/audit-resource-type.enum';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { CustomerDocumentUnlinkedPublisher } from '../events/customer-document-unlinked.publisher';
import { AppException } from '../../../../../shared/i18n/app.exception';

type Params = {
  organizationId: string;
  customerId: string;
  documentId: string;
  unlinkedByUserId: string;
};

type Response = void;

@Injectable()
export class UnlinkDocumentFromCustomerUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(UnlinkDocumentFromCustomerUseCase.name);

  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerDocument)
    private readonly customerDocumentModel: typeof CustomerDocument,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    private readonly customerDocumentUnlinkedPublisher: CustomerDocumentUnlinkedPublisher,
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

    const { organizationId, customerId, documentId, unlinkedByUserId } = params;

    // Get member ID
    const unlinkedByMemberId = await this.getCurrentMemberUseCase.execute(
      {
        userId: unlinkedByUserId,
        organizationId,
      },
      transaction,
    );

    // Verify customer exists
    const customer = await this.customerModel.findOne({
      where: {
        id: customerId,
        organizationId,
      },
      transaction,
    });

    if (!customer) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.customers.notFound');
    }

    // Find link
    const link = await this.customerDocumentModel.findOne({
      where: {
        customerId,
        documentId,
      },
      transaction,
    });

    if (!link) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.documentNotLinked',
      );
    }

    // Delete link
    await link.destroy({ transaction });

    // Audit log
    await this.auditService.log(
      {
        organizationId,
        userId: unlinkedByUserId,
        memberId: unlinkedByMemberId,
        action: AuditAction.UNLINK,
        resourceType: AuditResourceType.CUSTOMER,
        resourceId: customerId,
        metadata: {
          details: {
            documentId,
          },
        },
      },
      transaction,
    );

    // Publish event
    await this.customerDocumentUnlinkedPublisher.execute(
      {
        customerId,
        documentId,
        organizationId,
        unlinkedByUserId,
        unlinkedByMemberId,
      },
      transaction,
    );
  }
}
