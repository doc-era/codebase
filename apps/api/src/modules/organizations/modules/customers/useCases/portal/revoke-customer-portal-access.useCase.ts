import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../database/models/customer.model';
import CustomerAccount from '../../../../../../database/models/customer-account.model';
import CustomerAccountToken from '../../../../../../database/models/customer-account-token.model';
import { AuditService } from '../../../../../audit/audit.service';
import { AuditAction } from '../../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../../database/enums/audit-resource-type.enum';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';
import { GetCustomerPortalAccessUseCase } from './get-customer-portal-access.useCase';
import { PortalAccessResponse } from './portal-access.response';

type Params = {
  organizationId: string;
  customerId: string;
  userId: string;
};

@Injectable()
export class RevokeCustomerPortalAccessUseCase
  implements IUseCase<Params, PortalAccessResponse>
{
  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerAccount)
    private readonly accountModel: typeof CustomerAccount,
    @InjectModel(CustomerAccountToken)
    private readonly tokenModel: typeof CustomerAccountToken,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    private readonly getCustomerPortalAccessUseCase: GetCustomerPortalAccessUseCase,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<PortalAccessResponse> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { organizationId, customerId, userId } = params;

    const memberId = await this.getCurrentMemberUseCase.execute(
      { userId, organizationId },
      transaction,
    );

    const customer = await this.customerModel.findOne({
      where: { id: customerId, organizationId },
      attributes: ['id', 'name'],
      transaction,
    });
    if (!customer) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.customers.notFound');
    }

    const account = await this.accountModel.findOne({
      where: { customerId, organizationId },
      lock: transaction.LOCK.UPDATE,
      transaction,
    });
    if (!account) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.portalNoAccess',
      );
    }

    const previousStatus = account.status;
    await account.update({ status: 'disabled' }, { transaction });
    await this.tokenModel.update(
      { usedAt: new Date() },
      { where: { customerAccountId: account.id, usedAt: null }, transaction },
    );

    await this.auditService.log(
      {
        organizationId,
        userId,
        memberId,
        action: AuditAction.REMOVE,
        resourceType: AuditResourceType.CUSTOMER,
        resourceId: customerId,
        metadata: {
          details: { portalAccess: 'revoked', previousStatus },
        },
      },
      transaction,
    );

    return this.getCustomerPortalAccessUseCase.execute(
      { organizationId, customerId },
      transaction,
    );
  }
}
