import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import CustomerField from '../../../../../database/models/customer-field.model';
import Customer from '../../../../../database/models/customer.model';
import { AuditService } from '../../../../audit/audit.service';
import { AuditAction } from '../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../database/enums/audit-resource-type.enum';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { AppException } from '../../../../../shared/i18n/app.exception';

type Params = {
  organizationId: string;
  fieldId: string;
  deletedByUserId: string;
};

type Response = void;

@Injectable()
export class DeleteCustomerFieldUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(DeleteCustomerFieldUseCase.name);

  constructor(
    @InjectModel(CustomerField)
    private readonly customerFieldModel: typeof CustomerField,
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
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

    const { organizationId, fieldId, deletedByUserId } = params;

    // Get member ID
    const deletedByMemberId = await this.getCurrentMemberUseCase.execute(
      {
        userId: deletedByUserId,
        organizationId,
      },
      transaction,
    );

    // Find field
    const field = await this.customerFieldModel.findOne({
      where: {
        id: fieldId,
        organizationId,
      },
      transaction,
    });

    if (!field) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.fieldNotFound',
      );
    }

    // Check if any customers have non-null values for this field
    const customersWithFieldValue = await this.customerModel.count({
      where: {
        organizationId,
        [`metadata.${field.key}`]: { [require('sequelize').Op.ne]: null },
      },
      transaction,
    });

    if (customersWithFieldValue > 0) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.fieldInUse',
        { count: customersWithFieldValue },
      );
    }

    const before = {
      name: field.name,
      key: field.key,
      type: field.type,
    };

    // Soft delete
    await field.update(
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
        resourceType: AuditResourceType.CUSTOMER_FIELD,
        resourceId: field.id,
        metadata: {
          before,
        },
      },
      transaction,
    );
  }
}
