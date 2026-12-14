import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import CustomerField from '../../../../../database/models/customer-field.model';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { AppException } from '../../../../../shared/i18n/app.exception';

type Params = {
  organizationId: string;
  fieldId: string;
  userId: string;
};

type Response = {
  id: string;
  organizationId: string;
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
};

@Injectable()
export class GetCustomerFieldUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(GetCustomerFieldUseCase.name);

  constructor(
    @InjectModel(CustomerField)
    private readonly customerFieldModel: typeof CustomerField,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, fieldId, userId } = params;

    // Verify member belongs to organization
    await this.getCurrentMemberUseCase.execute({
      userId,
      organizationId,
    });

    // Find field
    const field = await this.customerFieldModel.findOne({
      where: {
        id: fieldId,
        organizationId,
      },
    });

    if (!field) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.customers.fieldNotFound',
      );
    }

    return {
      id: field.id,
      organizationId: field.organizationId,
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
    };
  }
}
