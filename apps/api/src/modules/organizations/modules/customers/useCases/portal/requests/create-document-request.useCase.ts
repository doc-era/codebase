import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { I18nService } from '../../../../../../../shared/i18n/i18n.service';
import { formatCalendarDay } from '../../../../../../../shared/utils/calendar-date';
import { IUseCase } from '../../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../../database/models/customer.model';
import CustomerAccount from '../../../../../../../database/models/customer-account.model';
import CustomerDocument from '../../../../../../../database/models/customer-document.model';
import CustomerDocumentRequest from '../../../../../../../database/models/customer-document-request.model';
import CustomerDocumentRequestFile from '../../../../../../../database/models/customer-document-request-file.model';
import CustomerServiceFlow from '../../../../../../../database/models/customer-service-flow.model';
import CustomerServiceFlowStep from '../../../../../../../database/models/customer-service-flow-step.model';
import CustomerSettings from '../../../../../../../database/models/customer-settings.model';
import Document from '../../../../../../../database/models/document.model';
import DocumentFolder from '../../../../../../../database/models/document-folder.model';
import Organization from '../../../../../../../database/models/organization.model';
import ServiceFlowStepDocument from '../../../../../../../database/models/service-flow-step-document.model';
import { AuditService } from '../../../../../../audit/audit.service';
import { AuditAction } from '../../../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../../../database/enums/audit-resource-type.enum';
import { PortalDocumentRequestedEmailUseCase } from '../../../../../../email/emails/portalDocumentRequested.useCase';
import { buildPortalUrl } from '../../../../../../portal/portal-url';
import { GetCurrentMemberUseCase } from '../../get-current-member.useCase';
import { assertPortalEnabled } from '../portal-document-sharing';
import {
  badRequest,
  DocumentRequestResponse,
  findActiveAccount,
  findCustomerOrFail,
  getOrganizationOrFail,
  INVALID_FOLDER,
  isClientFolder,
  NO_PORTAL_ACCESS,
  serializeRequests,
  todayInBrazil,
} from './document-request.shared';

type Params = {
  organizationId: string;
  customerId: string;
  userId: string;
  title?: string;
  description?: string;
  dueDate?: string;
  targetFolderId?: string;
  customerServiceFlowStepId?: string;
  serviceFlowStepDocumentId?: string;
};

@Injectable()
export class CreateDocumentRequestUseCase
  implements IUseCase<Params, DocumentRequestResponse>
{
  private readonly logger = new Logger(CreateDocumentRequestUseCase.name);

  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerSettings)
    private readonly settingsModel: typeof CustomerSettings,
    @InjectModel(CustomerAccount)
    private readonly accountModel: typeof CustomerAccount,
    @InjectModel(CustomerDocumentRequest)
    private readonly requestModel: typeof CustomerDocumentRequest,
    @InjectModel(CustomerDocumentRequestFile)
    private readonly fileModel: typeof CustomerDocumentRequestFile,
    @InjectModel(CustomerServiceFlow)
    private readonly flowModel: typeof CustomerServiceFlow,
    @InjectModel(CustomerServiceFlowStep)
    private readonly flowStepModel: typeof CustomerServiceFlowStep,
    @InjectModel(ServiceFlowStepDocument)
    private readonly expectedDocumentModel: typeof ServiceFlowStepDocument,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(CustomerDocument)
    private readonly customerDocumentModel: typeof CustomerDocument,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    private readonly requestedEmail: PortalDocumentRequestedEmailUseCase,
    private readonly i18n: I18nService,
  ) {}

  public async execute(params: Params): Promise<DocumentRequestResponse> {
    const { response, email } = await this.sequelize.transaction((t) =>
      this.create(params, t),
    );

    // Committed: a mail failure must not turn the request into a 500.
    try {
      const locale = await this.i18n.localeForCustomer(params.customerId);
      await this.requestedEmail.execute({
        to: email.to,
        subject: this.i18n.t(
          locale,
          'emails.portal.documentRequested.subject',
          {
            organizationName: email.organizationName,
          },
        ),
        locale,
        data: {
          organizationName: email.organizationName,
          customerName: email.customerName,
          title: response.title,
          description: response.description,
          dueDate: response.dueDate
            ? formatCalendarDay(response.dueDate, locale)
            : null,
          portalLink: buildPortalUrl(email.slug, '/solicitacoes'),
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to send document request email (customer ${params.customerId})`,
        error instanceof Error ? error.stack : '',
      );
    }
    return response;
  }

  private async create(
    params: Params,
    transaction: import('sequelize').Transaction,
  ) {
    const { organizationId, customerId, userId } = params;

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
    await assertPortalEnabled(this.settingsModel, organizationId, transaction);
    const account = await findActiveAccount(
      this.accountModel,
      organizationId,
      customerId,
      transaction,
    );
    if (!account) badRequest(NO_PORTAL_ACCESS);

    if (params.dueDate) {
      const valid =
        !Number.isNaN(Date.parse(`${params.dueDate}T00:00:00Z`)) &&
        new Date(`${params.dueDate}T00:00:00Z`)
          .toISOString()
          .startsWith(params.dueDate);
      if (!valid) badRequest('Prazo inválido');
      if (params.dueDate < todayInBrazil()) {
        badRequest('O prazo não pode estar no passado');
      }
    }

    // Service step and expected document must belong to this client's serviço.
    let title = params.title?.trim() || undefined;
    let flow: CustomerServiceFlow | null = null;
    let flowStep: CustomerServiceFlowStep | null = null;
    if (params.serviceFlowStepDocumentId && !params.customerServiceFlowStepId) {
      badRequest('Informe a etapa do documento esperado');
    }
    if (params.customerServiceFlowStepId) {
      flowStep = await this.flowStepModel.findByPk(
        params.customerServiceFlowStepId,
        { transaction },
      );
      flow = flowStep
        ? await this.flowModel.findOne({
            where: { id: flowStep.customerServiceFlowId, customerId },
            transaction,
          })
        : null;
      if (!flowStep || !flow) badRequest('Etapa inválida para este cliente');

      if (params.serviceFlowStepDocumentId) {
        const expected = await this.expectedDocumentModel.findOne({
          where: {
            id: params.serviceFlowStepDocumentId,
            stepId: flowStep!.serviceFlowStepId,
          },
          transaction,
        });
        if (!expected)
          badRequest('Documento esperado inválido para esta etapa');
        title = title ?? expected!.name;
      }
    }
    if (!title) badRequest('Informe o título da solicitação');

    // Destination: explicit, else the serviço folder, else the client's root.
    let targetFolderId: string | null = null;
    if (params.targetFolderId) {
      const ok = await isClientFolder(
        this.folderModel,
        organizationId,
        customer.folderId,
        params.targetFolderId,
        transaction,
      );
      if (!ok) badRequest(INVALID_FOLDER);
      targetFolderId = params.targetFolderId;
    } else {
      if (
        flow?.folderId &&
        (await isClientFolder(
          this.folderModel,
          organizationId,
          customer.folderId,
          flow.folderId,
          transaction,
        ))
      ) {
        targetFolderId = flow.folderId;
      } else {
        targetFolderId = customer.folderId;
      }
    }

    const request = await this.requestModel.create(
      {
        organizationId,
        customerId,
        title: title!,
        description: params.description?.trim() || null,
        dueDate: params.dueDate ?? null,
        targetFolderId,
        customerServiceFlowId: flow?.id ?? null,
        customerServiceFlowStepId: flowStep?.id ?? null,
        serviceFlowStepDocumentId: params.serviceFlowStepDocumentId ?? null,
        createdByMemberId: memberId,
      } as any,
      { transaction },
    );

    await this.auditService.log(
      {
        organizationId,
        userId,
        memberId,
        action: AuditAction.CREATE,
        resourceType: AuditResourceType.CUSTOMER,
        resourceId: customerId,
        metadata: {
          details: {
            documentRequest: 'created',
            requestId: request.id,
            title: request.title,
          },
        },
      },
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
      email: {
        to: account!.email,
        slug: organization.slug,
        organizationName: organization.name,
        customerName: customer.name,
      },
    };
  }
}
