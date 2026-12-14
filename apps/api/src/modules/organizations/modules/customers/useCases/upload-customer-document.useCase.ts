import { Injectable, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../database/models/customer.model';
import CustomerServiceFlow from '../../../../../database/models/customer-service-flow.model';
import DocumentFolder from '../../../../../database/models/document-folder.model';
import { CreateDocumentUseCase } from '../../documents/useCases/documents/create-document.useCase';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { CreateCustomerDocumentLinkUseCase } from './create-customer-document-link.useCase';
import { AppException } from '../../../../../shared/i18n/app.exception';

type Params = {
  organizationId: string;
  customerId: string;
  userId: string;
  name: string;
  description?: string;
  storageFileId: string;
  customerServiceFlowId?: string;
  /** Used only when neither the service nor the client has a live folder. */
  folderId?: string;
  /** Caller's membership id, already loaded by OrganizationPermissionsGuard; looked up when absent. */
  memberId?: string;
  /** Whether the caller has `customers.link_documents`. */
  canLinkToCustomer: boolean;
};

type Response = {
  id: string;
  versionId: string;
  folderId: string;
};

/**
 * Creates a document for a client and links it to the client in one
 * transaction. Target folder, in order: the service's folder (when
 * `customerServiceFlowId` is given), the client's folder, the `folderId`
 * from the request. Trashed folders are skipped.
 *
 * Linking needs `customers.link_documents`. Without it, a client-page upload
 * is refused; a service-step upload still creates the document (the step
 * attaches it afterwards) but leaves the client link out.
 */
@Injectable()
export class UploadCustomerDocumentUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerServiceFlow)
    private readonly customerServiceFlowModel: typeof CustomerServiceFlow,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    private readonly sequelize: Sequelize,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    private readonly createDocumentUseCase: CreateDocumentUseCase,
    private readonly createCustomerDocumentLinkUseCase: CreateCustomerDocumentLinkUseCase,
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

    const {
      organizationId,
      customerId,
      userId,
      name,
      description,
      storageFileId,
      customerServiceFlowId,
      canLinkToCustomer,
    } = params;

    if (!customerServiceFlowId && !canLinkToCustomer) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.customers.noPermissionLinkDocuments',
      );
    }

    const memberId =
      params.memberId ??
      (await this.getCurrentMemberUseCase.execute(
        { userId, organizationId },
        transaction,
      ));

    const customer = await this.customerModel.findOne({
      where: { id: customerId, organizationId },
      transaction,
    });

    if (!customer) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.customers.notFound');
    }

    const folderId = await this.resolveFolderId(params, customer, transaction);

    const document = await this.createDocumentUseCase.execute(
      {
        organizationId,
        name,
        description,
        folderId,
        storageFileId,
        createdByUserId: userId,
        memberId,
      },
      transaction,
    );

    if (canLinkToCustomer) {
      await this.createCustomerDocumentLinkUseCase.execute(
        {
          organizationId,
          customerId,
          documentId: document.id,
          userId,
          memberId,
        },
        transaction,
      );
    }

    return {
      id: document.id,
      // Always set: storageFileId is required, so the first version exists
      versionId: document.versionId!,
      folderId,
    };
  }

  private async resolveFolderId(
    params: Params,
    customer: Customer,
    transaction: Transaction,
  ): Promise<string> {
    const { organizationId, customerServiceFlowId } = params;

    if (customerServiceFlowId) {
      // Customer was already checked against the organization
      const customerServiceFlow = await this.customerServiceFlowModel.findOne({
        where: { id: customerServiceFlowId, customerId: customer.id },
        transaction,
      });

      if (!customerServiceFlow) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.customers.serviceFlowNotFound',
        );
      }

      const serviceFolder = await this.findLiveFolder(
        customerServiceFlow.folderId,
        organizationId,
        transaction,
      );
      if (serviceFolder) return serviceFolder.id;
    }

    const clientFolder = await this.findLiveFolder(
      customer.folderId,
      organizationId,
      transaction,
    );
    if (clientFolder) return clientFolder.id;

    if (params.folderId) {
      const folder = await this.findLiveFolder(
        params.folderId,
        organizationId,
        transaction,
      );
      if (!folder) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.documents.folderNotFound',
        );
      }
      return folder.id;
    }

    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'errors.customers.selectFolder',
    );
  }

  /** Default scope leaves out trashed folders. */
  private findLiveFolder(
    folderId: string | null | undefined,
    organizationId: string,
    transaction: Transaction,
  ): Promise<DocumentFolder | null> {
    if (!folderId) return Promise.resolve(null);
    return this.folderModel.findOne({
      where: { id: folderId, organizationId },
      transaction,
    });
  }
}
