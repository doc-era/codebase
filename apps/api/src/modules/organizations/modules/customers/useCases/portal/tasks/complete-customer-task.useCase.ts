import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../../database/models/customer.model';
import CustomerSettings from '../../../../../../../database/models/customer-settings.model';
import CustomerTask, {
  CustomerTaskStatus,
} from '../../../../../../../database/models/customer-task.model';
import Document from '../../../../../../../database/models/document.model';
import OrganizationMember from '../../../../../../../database/models/organization-member.model';
import { AuditService } from '../../../../../../audit/audit.service';
import { AuditAction } from '../../../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../../../database/enums/audit-resource-type.enum';
import { GetCurrentMemberUseCase } from '../../get-current-member.useCase';
import { assertPortalEnabled } from '../portal-document-sharing';
import { findCustomerOrFail } from '../requests/document-request.shared';
import {
  assertOpen,
  createNextTaskIfRepeating,
  CustomerTaskResponse,
  lockTaskOrFail,
  serializeTasks,
} from './customer-task.shared';

type Params = {
  organizationId: string;
  customerId: string;
  taskId: string;
  userId: string;
};

/** A member marks an open task as done; a repeating one gets its next task. */
@Injectable()
export class CompleteCustomerTaskUseCase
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
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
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

      await task.update(
        {
          status: CustomerTaskStatus.DONE,
          completedAt: new Date(),
          completedByMemberId: memberId,
          completedByCustomerAccountId: null,
        },
        { transaction },
      );
      await createNextTaskIfRepeating(task, transaction);

      await this.auditService.log(
        {
          organizationId,
          userId,
          memberId,
          action: AuditAction.EDIT,
          resourceType: AuditResourceType.CUSTOMER,
          resourceId: customerId,
          metadata: {
            details: { task: 'completed', taskId: task.id, title: task.title },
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
