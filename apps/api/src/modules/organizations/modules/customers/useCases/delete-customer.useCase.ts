import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../database/models/customer.model';
import { AuditService } from '../../../../audit/audit.service';
import { AuditAction } from '../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../database/enums/audit-resource-type.enum';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { CustomerDeletedPublisher } from '../events/customer-deleted.publisher';

type Params = {
  organizationId: string;
  customerId: string;
  deletedByUserId: string;
};

type Response = void;

@Injectable()
export class DeleteCustomerUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(DeleteCustomerUseCase.name);

  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    private readonly customerDeletedPublisher: CustomerDeletedPublisher,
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

    const { organizationId, customerId, deletedByUserId } = params;

    // Get member ID from user ID
    const deletedByMemberId = await this.getCurrentMemberUseCase.execute(
      {
        userId: deletedByUserId,
        organizationId,
      },
      transaction,
    );

    // Find customer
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

    const before = {
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      document: customer.document,
      isActive: customer.isActive,
    };

    // Soft delete
    await customer.update(
      {
        deletedAt: new Date(),
      },
      { transaction },
    );

    // Audit log
    await this.auditService.log(
      {
        organizationId,
        userId: deletedByUserId,
        memberId: deletedByMemberId,
        action: AuditAction.DELETE,
        resourceType: AuditResourceType.CUSTOMER,
        resourceId: customer.id,
        metadata: {
          before,
        },
      },
      transaction,
    );

    // Publish event
    await this.customerDeletedPublisher.execute(
      {
        customerId: customer.id,
        organizationId,
        deletedByUserId,
        deletedByMemberId,
      },
      transaction,
    );
  }
}
