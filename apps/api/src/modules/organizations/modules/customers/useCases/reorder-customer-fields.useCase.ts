import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import CustomerField from '../../../../../database/models/customer-field.model';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';

type Params = {
  organizationId: string;
  fieldOrders: Array<{ fieldId: string; displayOrder: number }>;
  updatedByUserId: string;
};

type Response = void;

@Injectable()
export class ReorderCustomerFieldsUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(ReorderCustomerFieldsUseCase.name);

  constructor(
    @InjectModel(CustomerField)
    private readonly customerFieldModel: typeof CustomerField,
    private readonly sequelize: Sequelize,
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

    const { organizationId, fieldOrders, updatedByUserId } = params;

    // Get member ID
    await this.getCurrentMemberUseCase.execute(
      {
        userId: updatedByUserId,
        organizationId,
      },
      transaction,
    );

    // Validate all fields belong to organization
    const fieldIds = fieldOrders.map((fo) => fo.fieldId);
    const fields = await this.customerFieldModel.findAll({
      where: {
        id: fieldIds,
        organizationId,
      },
      transaction,
    });

    if (fields.length !== fieldIds.length) {
      throw new NotFoundException('Um ou mais campos não encontrados');
    }

    // Validate no duplicate display orders
    const orders = fieldOrders.map((fo) => fo.displayOrder);
    const uniqueOrders = new Set(orders);
    if (uniqueOrders.size !== orders.length) {
      throw new BadRequestException(
        'Não é permitido ter campos com a mesma ordem de exibição',
      );
    }

    // Update display orders
    for (const fieldOrder of fieldOrders) {
      await this.customerFieldModel.update(
        {
          displayOrder: fieldOrder.displayOrder,
        },
        {
          where: {
            id: fieldOrder.fieldId,
            organizationId,
          },
          transaction,
        },
      );
    }
  }
}

