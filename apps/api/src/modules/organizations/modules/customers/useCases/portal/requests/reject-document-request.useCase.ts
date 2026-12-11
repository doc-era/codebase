import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { I18nService } from '../../../../../../../shared/i18n/i18n.service';
import { IUseCase } from '../../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../../database/models/customer.model';
import CustomerAccount from '../../../../../../../database/models/customer-account.model';
import CustomerDocument from '../../../../../../../database/models/customer-document.model';
import CustomerDocumentRequest, {
  CustomerDocumentRequestStatus,
} from '../../../../../../../database/models/customer-document-request.model';
import CustomerDocumentRequestFile from '../../../../../../../database/models/customer-document-request-file.model';
import CustomerServiceFlow from '../../../../../../../database/models/customer-service-flow.model';
import Document from '../../../../../../../database/models/document.model';
import DocumentFolder from '../../../../../../../database/models/document-folder.model';
import Organization from '../../../../../../../database/models/organization.model';
import { AuditService } from '../../../../../../audit/audit.service';
import { AuditAction } from '../../../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../../../database/enums/audit-resource-type.enum';
import { PortalDocumentRequestRejectedEmailUseCase } from '../../../../../../email/emails/portalDocumentRequestRejected.useCase';
import { buildPortalUrl } from '../../../../../../portal/portal-url';
import { GetCurrentMemberUseCase } from '../../get-current-member.useCase';
import {
  assertStatus,
  DocumentRequestResponse,
  findActiveAccount,
  findCustomerOrFail,
  getOrganizationOrFail,
  lockRequestOrFail,
  serializeRequests,
  unlinkRequestFilesFromServiceSteps,
} from './document-request.shared';

type Params = {
  organizationId: string;
  customerId: string;
  requestId: string;
  userId: string;
  reason: string;
};

@Injectable()
export class RejectDocumentRequestUseCase
  implements IUseCase<Params, DocumentRequestResponse>
{
  private readonly logger = new Logger(RejectDocumentRequestUseCase.name);

  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerDocumentRequest)
    private readonly requestModel: typeof CustomerDocumentRequest,
    @InjectModel(CustomerDocumentRequestFile)
    private readonly fileModel: typeof CustomerDocumentRequestFile,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(CustomerServiceFlow)
    private readonly flowModel: typeof CustomerServiceFlow,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(CustomerDocument)
    private readonly customerDocumentModel: typeof CustomerDocument,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    @InjectModel(CustomerAccount)
    private readonly accountModel: typeof CustomerAccount,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    private readonly rejectedEmail: PortalDocumentRequestRejectedEmailUseCase,
    private readonly i18n: I18nService,
  ) {}

  public async execute(params: Params): Promise<DocumentRequestResponse> {
    const { response, email } = await this.sequelize.transaction((t) =>
      this.reject(params, t),
    );

    // Committed: a mail failure must not turn the rejection into a 500.
    if (email) {
      try {
        const locale = await this.i18n.localeForCustomer(params.customerId);
        await this.rejectedEmail.execute({
          to: email.to,
          subject: this.i18n.t(
            locale,
            'emails.portal.documentRequestRejected.subject',
            { organizationName: email.organizationName },
          ),
          locale,
          data: {
            organizationName: email.organizationName,
            customerName: email.customerName,
            title: response.title,
            reason: params.reason,
            portalLink: buildPortalUrl(email.slug, '/solicitacoes'),
          },
        });
      } catch (error) {
        this.logger.error(
          `Failed to send document request rejection email (customer ${params.customerId})`,
          error instanceof Error ? error.stack : '',
        );
      }
    }
    return response;
  }

  private async reject(
    params: Params,
    transaction: import('sequelize').Transaction,
  ) {
    const { organizationId, customerId, requestId, userId } = params;
    const reason = params.reason.trim();

    const memberId = await this.getCurrentMemberUseCase.execute(
      { userId, organizationId },
      transaction,
    );
    const customer = await findCustomerOrFail(
      this.customerModel,
      organizationId,
      customerId,
      transaction,
    );
    const request = await lockRequestOrFail(
      this.requestModel,
      params,
      transaction,
    );
    assertStatus(request, CustomerDocumentRequestStatus.SUBMITTED);

    await request.update(
      {
        status: CustomerDocumentRequestStatus.PENDING,
        rejectionReason: reason,
        reviewedByMemberId: memberId,
        reviewedAt: new Date(),
      },
      { transaction },
    );

    // The rejected files go back to the firm only: the client no longer sees them.
    const files = await this.fileModel.findAll({
      where: { requestId },
      attributes: ['documentId'],
      transaction,
    });
    if (files.length > 0) {
      await this.customerDocumentModel.update(
        { visibleInPortal: false },
        {
          where: { customerId, documentId: files.map((f) => f.documentId) },
          transaction,
        },
      );
    }
    await unlinkRequestFilesFromServiceSteps(
      this.fileModel,
      customerId,
      requestId,
      transaction,
    );

    await this.auditService.log(
      {
        organizationId,
        userId,
        memberId,
        action: AuditAction.REJECT,
        resourceType: AuditResourceType.CUSTOMER,
        resourceId: customerId,
        metadata: {
          details: {
            documentRequest: 'rejected',
            requestId,
            title: request.title,
          },
        },
      },
      transaction,
    );

    const account = await findActiveAccount(
      this.accountModel,
      organizationId,
      customerId,
      transaction,
    );
    const organization = await getOrganizationOrFail(
      this.organizationModel,
      organizationId,
      transaction,
    );
    const [response] = await serializeRequests(
      {
        folderModel: this.folderModel,
        flowModel: this.flowModel,
        fileModel: this.fileModel,
        documentModel: this.documentModel,
        customerDocumentModel: this.customerDocumentModel,
      },
      customerId,
      [request],
      transaction,
    );
    return {
      response,
      email: account
        ? {
            to: account.email,
            slug: organization.slug,
            organizationName: organization.name,
            customerName: customer.name,
          }
        : null,
    };
  }
}
