import {
  Injectable,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../database/models/customer.model';
import Document from '../../../../../database/models/document.model';
import CustomerDocument from '../../../../../database/models/customer-document.model';
import { AuditService } from '../../../../audit/audit.service';
import { AuditAction } from '../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../database/enums/audit-resource-type.enum';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { CheckDocumentAccessUseCase } from '../../documents/useCases/check-document-access.useCase';
import { CustomerDocumentLinkedPublisher } from '../events/customer-document-linked.publisher';

type Params = {
  organizationId: string;
  customerId: string;
  documentId: string;
  linkedByUserId: string;
};

type Response = {
  id: string;
  customerId: string;
  documentId: string;
  createdAt: Date;
};

@Injectable()
export class LinkDocumentToCustomerUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(LinkDocumentToCustomerUseCase.name);

  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(CustomerDocument)
    private readonly customerDocumentModel: typeof CustomerDocument,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    private readonly checkDocumentAccessUseCase: CheckDocumentAccessUseCase,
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

    const { organizationId, customerId, documentId, linkedByUserId } = params;

    // Get member ID
    const linkedByMemberId = await this.getCurrentMemberUseCase.execute(
      {
        userId: linkedByUserId,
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
      throw new NotFoundException('Cliente não encontrado');
    }

    // Verify document exists and user has access
    const accessCheck = await this.checkDocumentAccessUseCase.execute({
      organizationId,
      documentId,
      userId: linkedByUserId,
    });

    if (!accessCheck.hasAccess) {
      throw new NotFoundException('Documento não encontrado ou sem acesso');
    }

    // Check if link already exists
    const existingLink = await this.customerDocumentModel.findOne({
      where: {
        customerId,
        documentId,
      },
      transaction,
    });

    if (existingLink) {
      throw new ConflictException('Documento já está vinculado a este cliente');
    }

    // Create link
    const link = await this.customerDocumentModel.create(
      {
        customerId,
        documentId,
        linkedByMemberId,
      },
      { transaction },
    );

    // Audit log
    await this.auditService.log(
      {
        organizationId,
        userId: linkedByUserId,
        memberId: linkedByMemberId,
        action: AuditAction.LINK,
        resourceType: AuditResourceType.CUSTOMER,
        resourceId: customerId,
        metadata: {
          details: {
            documentId,
            documentName: (
              await this.documentModel.findByPk(documentId, { transaction })
            )?.name,
          },
        },
      },
      transaction,
    );

    // Publish event
    await this.customerDocumentLinkedPublisher.execute(
      {
        customerId,
        documentId,
        organizationId,
        linkedByUserId,
        linkedByMemberId,
      },
      transaction,
    );

    return {
      id: link.id,
      customerId: link.customerId,
      documentId: link.documentId,
      createdAt: link.createdAt,
    };
  }
}
