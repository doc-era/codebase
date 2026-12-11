import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../database/models/customer.model';
import CustomerAccount from '../../../../../../database/models/customer-account.model';
import Organization from '../../../../../../database/models/organization.model';
import {
  PortalAccessResponse,
  toPortalAccessResponse,
} from './portal-access.response';

type Params = {
  organizationId: string;
  customerId: string;
};

@Injectable()
export class GetCustomerPortalAccessUseCase
  implements IUseCase<Params, PortalAccessResponse>
{
  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerAccount)
    private readonly accountModel: typeof CustomerAccount,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<PortalAccessResponse> {
    const { organizationId, customerId } = params;

    const customer = await this.customerModel.findOne({
      where: { id: customerId, organizationId },
      attributes: ['id'],
      transaction,
    });
    if (!customer) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.customers.notFound');
    }

    const [account, organization] = await Promise.all([
      this.accountModel.findOne({
        where: { customerId, organizationId },
        transaction,
      }),
      this.organizationModel.findByPk(organizationId, {
        attributes: ['id', 'slug'],
        transaction,
      }),
    ]);
    if (!organization) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.portal.requests.organizationNotFound',
      );
    }

    return toPortalAccessResponse(account, organization.slug);
  }
}
