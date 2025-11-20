import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import CustomerField from '../../../../../database/models/customer-field.model';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';

type Params = {
  organizationId: string;
  userId: string;
};

type Response = {
  data: {
    id: string;
    name: string;
    key: string;
    type: string;
    isRequired: boolean;
    defaultValue: string | null;
    options: string[] | null;
    validationRules: Record<string, any> | null;
    displayOrder: number;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }[];
};

@Injectable()
export class ListCustomerFieldsUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(ListCustomerFieldsUseCase.name);

  constructor(
    @InjectModel(CustomerField)
    private readonly customerFieldModel: typeof CustomerField,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, userId } = params;

    // Verify member belongs to organization
    await this.getCurrentMemberUseCase.execute({
      userId,
      organizationId,
    });

    // Get all active fields ordered by display order
    const fields = await this.customerFieldModel.findAll({
      where: {
        organizationId,
      },
      order: [['displayOrder', 'ASC']],
    });

    return {
      data: fields.map((field) => ({
        id: field.id,
        name: field.name,
        key: field.key,
        type: field.type,
        isRequired: field.isRequired,
        defaultValue: field.defaultValue,
        options: field.options,
        validationRules: field.validationRules,
        displayOrder: field.displayOrder,
        isActive: field.isActive,
        createdAt: field.createdAt,
        updatedAt: field.updatedAt,
      })),
    };
  }
}
