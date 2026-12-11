import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { I18nService } from '../../../../../../../shared/i18n/i18n.service';
import { formatCalendarDay } from '../../../../../../../shared/utils/calendar-date';
import { IUseCase } from '../../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../../database/models/customer.model';
import CustomerAccount from '../../../../../../../database/models/customer-account.model';
import CustomerDocument from '../../../../../../../database/models/customer-document.model';
import CustomerSettings from '../../../../../../../database/models/customer-settings.model';
import CustomerTask, {
  CustomerTaskRecurrence,
} from '../../../../../../../database/models/customer-task.model';
import Document from '../../../../../../../database/models/document.model';
import Organization from '../../../../../../../database/models/organization.model';
import OrganizationMember from '../../../../../../../database/models/organization-member.model';
import { AuditService } from '../../../../../../audit/audit.service';
import { AuditAction } from '../../../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../../../database/enums/audit-resource-type.enum';
import { PortalTaskCreatedEmailUseCase } from '../../../../../../email/emails/portalTaskCreated.useCase';
import { buildPortalUrl } from '../../../../../../portal/portal-url';
import { GetCurrentMemberUseCase } from '../../get-current-member.useCase';
import { CheckDocumentAccessUseCase } from '../../../../documents/useCases/check-document-access.useCase';
import { assertPortalEnabled } from '../portal-document-sharing';
import { ShareCustomerDocumentUseCase } from '../share-customer-document.useCase';
import {
  badRequest,
  findActiveAccount,
  findCustomerOrFail,
  getOrganizationOrFail,
  NO_PORTAL_ACCESS,
} from '../requests/document-request.shared';
import { todayForTasks } from '../../../services/task-dates';
import {
  attachDocumentOrFail,
  CustomerTaskResponse,
  isValidCalendarDay,
  serializeTasks,
} from './customer-task.shared';

type Params = {
  organizationId: string;
  customerId: string;
  userId: string;
  title: string;
  description?: string;
  dueDate: string;
  recurrence?: string;
  documentId?: string;
};

@Injectable()
export class CreateCustomerTaskUseCase
  implements IUseCase<Params, CustomerTaskResponse>
{
  private readonly logger = new Logger(CreateCustomerTaskUseCase.name);

  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerSettings)
    private readonly settingsModel: typeof CustomerSettings,
    @InjectModel(CustomerAccount)
    private readonly accountModel: typeof CustomerAccount,
    @InjectModel(CustomerTask)
    private readonly taskModel: typeof CustomerTask,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(CustomerDocument)
    private readonly customerDocumentModel: typeof CustomerDocument,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    private readonly checkDocumentAccess: CheckDocumentAccessUseCase,
    private readonly shareDocument: ShareCustomerDocumentUseCase,
    private readonly taskCreatedEmail: PortalTaskCreatedEmailUseCase,
    private readonly i18n: I18nService,
  ) {}

  public async execute(params: Params): Promise<CustomerTaskResponse> {
    const { response, email } = await this.sequelize.transaction((t) =>
      this.create(params, t),
    );

    // Committed: a mail failure must not turn the task into a 500.
    try {
      const locale = await this.i18n.localeForCustomer(params.customerId);
      await this.taskCreatedEmail.execute({
        to: email.to,
        subject: this.i18n.t(locale, 'emails.portal.taskCreated.subject', {
          organizationName: email.organizationName,
        }),
        locale,
        data: {
          organizationName: email.organizationName,
          customerName: email.customerName,
          title: response.title,
          description: response.description,
          dueDate: formatCalendarDay(response.dueDate, locale),
          portalLink: buildPortalUrl(email.slug, '/tarefas'),
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to send task email (customer ${params.customerId})`,
        error instanceof Error ? error.stack : '',
      );
    }
    return response;
  }

  private async create(params: Params, transaction: Transaction) {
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
    // The portal rejects inactive clients, so a task would never be seen
    if (!account || !customer.isActive) badRequest(NO_PORTAL_ACCESS);

    if (!isValidCalendarDay(params.dueDate))
      badRequest('errors.customers.dueDateInvalid');
    if (params.dueDate < todayForTasks()) {
      badRequest('errors.customers.dueDatePast');
    }

    if (params.documentId) {
      await attachDocumentOrFail(
        {
          documentModel: this.documentModel,
          customerDocumentModel: this.customerDocumentModel,
          checkDocumentAccess: this.checkDocumentAccess,
          shareDocument: this.shareDocument,
        },
        {
          organizationId,
          customerId,
          documentId: params.documentId,
          userId,
        },
        transaction,
      );
    }

    // A new series: its first task's id is the series id.
    const task = this.taskModel.build({
      organizationId,
      customerId,
      title: params.title.trim(),
      description: params.description?.trim() || null,
      dueDate: params.dueDate,
      recurrence:
        (params.recurrence as CustomerTaskRecurrence) ??
        CustomerTaskRecurrence.NONE,
      documentId: params.documentId ?? null,
      createdByMemberId: memberId,
    } as any);
    task.seriesId = task.id;
    await task.save({ transaction });

    await this.auditService.log(
      {
        organizationId,
        userId,
        memberId,
        action: AuditAction.CREATE,
        resourceType: AuditResourceType.CUSTOMER,
        resourceId: customerId,
        metadata: {
          details: { task: 'created', taskId: task.id, title: task.title },
        },
      },
      transaction,
    );

    const organization = await getOrganizationOrFail(
      this.organizationModel,
      organizationId,
      transaction,
    );
    const [response] = await serializeTasks(
      {
        documentModel: this.documentModel,
        memberModel: this.memberModel,
        customerModel: this.customerModel,
      },
      organizationId,
      customerId,
      [task],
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
