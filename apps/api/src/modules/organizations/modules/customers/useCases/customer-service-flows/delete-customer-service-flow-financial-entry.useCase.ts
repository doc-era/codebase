import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../../database/models/customer.model';
import CustomerServiceFlow from '../../../../../../database/models/customer-service-flow.model';
import CustomerServiceFlowFinancialEntry from '../../../../../../database/models/customer-service-flow-financial-entry.model';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';

type Params = {
  organizationId: string;
  customerId: string;
  customerServiceFlowId: string;
  entryId: string;
  userId: string;
};

@Injectable()
export class DeleteCustomerServiceFlowFinancialEntryUseCase
  implements IUseCase<Params, void>
{
  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerServiceFlow)
    private readonly customerServiceFlowModel: typeof CustomerServiceFlow,
    @InjectModel(CustomerServiceFlowFinancialEntry)
    private readonly financialEntryModel: typeof CustomerServiceFlowFinancialEntry,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  public async execute(params: Params): Promise<void> {
    const {
      organizationId,
      customerId,
      customerServiceFlowId,
      entryId,
      userId,
    } = params;

    await this.getCurrentMemberUseCase.execute({
      userId,
      organizationId,
    });

    const customer = await this.customerModel.findOne({
      where: {
        id: customerId,
        organizationId,
        deletedAt: null,
      },
    });
    if (!customer) {
      throw new NotFoundException('Cliente não encontrado');
    }

    const customerServiceFlow = await this.customerServiceFlowModel.findOne({
      where: {
        id: customerServiceFlowId,
        customerId,
        deletedAt: null,
      },
    });
    if (!customerServiceFlow) {
      throw new NotFoundException('Contratação de serviço não encontrada');
    }

    const entry = await this.financialEntryModel.findOne({
      where: {
        id: entryId,
        customerServiceFlowId,
      },
    });
    if (!entry) {
      throw new NotFoundException('Lançamento financeiro não encontrado');
    }

    await entry.destroy();
  }
}
