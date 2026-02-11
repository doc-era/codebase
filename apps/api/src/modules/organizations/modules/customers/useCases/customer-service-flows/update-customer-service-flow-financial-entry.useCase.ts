import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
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
  type?: string;
  amount?: number;
  currency?: string;
  entryDate?: string;
  description?: string;
  reference?: string;
};

type Response = {
  id: string;
  type: string;
  amount: string;
  currency: string;
  entryDate: string;
  description: string | null;
  reference: string | null;
  createdAt: Date;
  updatedAt: Date;
};

const ENTRY_TYPES = ['revenue', 'cost'];

@Injectable()
export class UpdateCustomerServiceFlowFinancialEntryUseCase
  implements IUseCase<Params, Response>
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

  public async execute(params: Params): Promise<Response> {
    const {
      organizationId,
      customerId,
      customerServiceFlowId,
      entryId,
      userId,
      type,
      amount,
      currency,
      entryDate,
      description,
      reference,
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

    if (type !== undefined && !ENTRY_TYPES.includes(type)) {
      throw new BadRequestException(
        `Tipo inválido. Use: ${ENTRY_TYPES.join(', ')}`,
      );
    }
    if (entryDate !== undefined) {
      const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
      if (!dateRegex.test(entryDate)) {
        throw new BadRequestException(
          'Data do lançamento deve estar no formato YYYY-MM-DD',
        );
      }
    }

    if (type !== undefined) entry.type = type;
    if (amount !== undefined) entry.amount = String(amount);
    if (currency !== undefined)
      entry.currency = currency.toUpperCase().slice(0, 3);
    if (entryDate !== undefined) entry.entryDate = entryDate;
    if (description !== undefined) entry.description = description;
    if (reference !== undefined) entry.reference = reference;

    await entry.save();

    return {
      id: entry.id,
      type: entry.type,
      amount: entry.amount,
      currency: entry.currency,
      entryDate: entry.entryDate,
      description: entry.description,
      reference: entry.reference,
      createdAt: entry.createdAt,
      updatedAt: entry.updatedAt,
    };
  }
}
