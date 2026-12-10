import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../../database/models/customer.model';
import CustomerTask, {
  CustomerTaskStatus,
} from '../../../../../../../database/models/customer-task.model';
import Document from '../../../../../../../database/models/document.model';
import OrganizationMember from '../../../../../../../database/models/organization-member.model';
import { findCustomerOrFail } from '../requests/document-request.shared';
import {
  CustomerTaskResponse,
  serializeTasks,
  sortTasks,
} from './customer-task.shared';

type Params = {
  organizationId: string;
  customerId: string;
  status?: CustomerTaskStatus;
};

@Injectable()
export class ListCustomerTasksUseCase
  implements IUseCase<Params, CustomerTaskResponse[]>
{
  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerTask)
    private readonly taskModel: typeof CustomerTask,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(params: Params): Promise<CustomerTaskResponse[]> {
    const { organizationId, customerId, status } = params;
    return this.sequelize.transaction(async (transaction) => {
      await findCustomerOrFail(
        this.customerModel,
        organizationId,
        customerId,
        transaction,
      );
      const tasks = await this.taskModel.findAll({
        where: { organizationId, customerId, ...(status ? { status } : {}) },
        transaction,
      });
      return serializeTasks(
        {
          documentModel: this.documentModel,
          memberModel: this.memberModel,
          customerModel: this.customerModel,
        },
        organizationId,
        customerId,
        sortTasks(tasks),
        transaction,
      );
    });
  }
}
