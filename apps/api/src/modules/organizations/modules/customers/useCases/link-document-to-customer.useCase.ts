import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../database/models/customer.model';
import CustomerDocument from '../../../../../database/models/customer-document.model';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { CheckDocumentAccessUseCase } from '../../documents/useCases/check-document-access.useCase';
import { CreateCustomerDocumentLinkUseCase } from './create-customer-document-link.useCase';
import { ShareCustomerDocumentUseCase } from './portal/share-customer-document.useCase';
import { AppException } from '../../../../../shared/i18n/app.exception';

type Params = {
  organizationId: string;
  customerId: string;
  documentId: string;
  linkedByUserId: string;
  /** Also share the document in the client portal (needs the portal enabled). */
  visibleInPortal?: boolean;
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
    @InjectModel(CustomerDocument)
    private readonly customerDocumentModel: typeof CustomerDocument,
    private readonly sequelize: Sequelize,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    private readonly checkDocumentAccessUseCase: CheckDocumentAccessUseCase,
    private readonly createCustomerDocumentLinkUseCase: CreateCustomerDocumentLinkUseCase,
    private readonly shareCustomerDocumentUseCase: ShareCustomerDocumentUseCase,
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
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.customers.notFound');
    }

    // Verify document exists and user has access
    const accessCheck = await this.checkDocumentAccessUseCase.execute({
      organizationId,
      documentId,
      userId: linkedByUserId,
    });

    if (!accessCheck.hasAccess) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.documentNotFoundOrNoAccess',
      );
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
      throw new AppException(
        HttpStatus.CONFLICT,
        'errors.customers.documentAlreadyLinked',
      );
    }

    const link = await this.createCustomerDocumentLinkUseCase.execute(
      {
        organizationId,
        customerId,
        documentId,
        userId: linkedByUserId,
        memberId: linkedByMemberId,
      },
      transaction,
    );

    if (params.visibleInPortal) {
      await this.shareCustomerDocumentUseCase.execute(
        {
          organizationId,
          customerId,
          documentId,
          userId: linkedByUserId,
        },
        transaction,
      );
    }

    return {
      id: link.id,
      customerId: link.customerId,
      documentId: link.documentId,
      createdAt: link.createdAt,
    };
  }
}
