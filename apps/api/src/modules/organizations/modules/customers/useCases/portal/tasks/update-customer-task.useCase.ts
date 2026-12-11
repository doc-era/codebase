import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../../database/models/customer.model';
import CustomerDocument from '../../../../../../../database/models/customer-document.model';
import CustomerSettings from '../../../../../../../database/models/customer-settings.model';
import CustomerTaskReminderSent from '../../../../../../../database/models/customer-task-reminder-sent.model';
import CustomerTask, {
  CustomerTaskRecurrence,
} from '../../../../../../../database/models/customer-task.model';
import Document from '../../../../../../../database/models/document.model';
import OrganizationMember from '../../../../../../../database/models/organization-member.model';
import { AuditService } from '../../../../../../audit/audit.service';
import { AuditAction } from '../../../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../../../database/enums/audit-resource-type.enum';
import { GetCurrentMemberUseCase } from '../../get-current-member.useCase';
import { CheckDocumentAccessUseCase } from '../../../../documents/useCases/check-document-access.useCase';
import { assertPortalEnabled } from '../portal-document-sharing';
import { ShareCustomerDocumentUseCase } from '../share-customer-document.useCase';
import {
  badRequest,
  findCustomerOrFail,
} from '../requests/document-request.shared';
import { todayForTasks } from '../../../services/task-dates';
import {
  assertOpen,
  attachDocumentOrFail,
  CustomerTaskResponse,
  isValidCalendarDay,
  lockTaskOrFail,
  serializeTasks,
} from './customer-task.shared';

type Params = {
  organizationId: string;
  customerId: string;
  taskId: string;
  userId: string;
  title?: string;
  description?: string | null;
  dueDate?: string;
  recurrence?: string;
  /** null removes the document. */
  documentId?: string | null;
};

@Injectable()
export class UpdateCustomerTaskUseCase
  implements IUseCase<Params, CustomerTaskResponse>
{
  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerSettings)
    private readonly settingsModel: typeof CustomerSettings,
    @InjectModel(CustomerTask)
    private readonly taskModel: typeof CustomerTask,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(CustomerDocument)
    private readonly customerDocumentModel: typeof CustomerDocument,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    private readonly checkDocumentAccess: CheckDocumentAccessUseCase,
    private readonly shareDocument: ShareCustomerDocumentUseCase,
  ) {}

  public async execute(params: Params): Promise<CustomerTaskResponse> {
    const { organizationId, customerId, userId } = params;
    return this.sequelize.transaction(async (transaction) => {
      const memberId = await this.getCurrentMemberUseCase.execute(
        { userId, organizationId },
        transaction,
      );
      await findCustomerOrFail(
        this.customerModel,
        organizationId,
        customerId,
        transaction,
      );
      await assertPortalEnabled(
        this.settingsModel,
        organizationId,
        transaction,
      );
      const task = await lockTaskOrFail(this.taskModel, params, transaction);
      assertOpen(task);

      const changes: Partial<CustomerTask> = {};
      if (params.title !== undefined) {
        const title = params.title.trim();
        if (!title) badRequest('errors.customers.taskTitleEmpty');
        changes.title = title;
      }
      if (params.description !== undefined) {
        changes.description = params.description?.trim() || null;
      }
      if (params.dueDate !== undefined && params.dueDate !== task.dueDate) {
        if (!isValidCalendarDay(params.dueDate))
          badRequest('errors.customers.dueDateInvalid');
        if (params.dueDate < todayForTasks()) {
          badRequest('errors.customers.dueDatePast');
        }
        changes.dueDate = params.dueDate;
        // A new date starts the reminder cycle over (days_3, days_1, due_day)
        await CustomerTaskReminderSent.destroy({
          where: { customerTaskId: task.id },
          transaction,
        });
      }
      if (params.recurrence !== undefined) {
        changes.recurrence = params.recurrence as CustomerTaskRecurrence;
      }
      if (params.documentId !== undefined) {
        if (params.documentId === null) {
          changes.documentId = null;
        } else if (params.documentId !== task.documentId) {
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
          changes.documentId = params.documentId;
        }
      }
      await task.update(changes, { transaction });

      await this.auditService.log(
        {
          organizationId,
          userId,
          memberId,
          action: AuditAction.EDIT,
          resourceType: AuditResourceType.CUSTOMER,
          resourceId: customerId,
          metadata: {
            details: { task: 'updated', taskId: task.id, title: task.title },
          },
        },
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
      return response;
    });
  }
}
