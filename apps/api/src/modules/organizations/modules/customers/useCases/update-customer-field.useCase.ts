import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import CustomerField, {
  CustomerFieldType,
} from '../../../../../database/models/customer-field.model';
import { AuditService } from '../../../../audit/audit.service';
import { AuditAction } from '../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../database/enums/audit-resource-type.enum';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { AppException } from '../../../../../shared/i18n/app.exception';

type Params = {
  organizationId: string;
  fieldId: string;
  name?: string;
  key?: string;
  type?: CustomerFieldType;
  isRequired?: boolean;
  defaultValue?: string;
  options?: string[];
  validationRules?: Record<string, any>;
  displayOrder?: number;
  isActive?: boolean;
  updatedByUserId: string;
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
export class UpdateCustomerFieldUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(UpdateCustomerFieldUseCase.name);

  constructor(
    @InjectModel(CustomerField)
    private readonly customerFieldModel: typeof CustomerField,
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

    const {
      organizationId,
      fieldId,
      name,
      key,
      type,
      isRequired,
      defaultValue,
      options,
      validationRules,
      displayOrder,
      isActive,
      updatedByUserId,
    } = params;

    // Get member ID
    const updatedByMemberId = await this.getCurrentMemberUseCase.execute(
      {
        userId: updatedByUserId,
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

    const before = {
      name: field.name,
      key: field.key,
      type: field.type,
      isRequired: field.isRequired,
      displayOrder: field.displayOrder,
      isActive: field.isActive,
    };

    // Validate key format if changing
    if (key !== undefined && key !== field.key) {
      const keyRegex = /^[a-z][a-z0-9_]*$/;
      if (!keyRegex.test(key)) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.customers.fieldKeyFormat',
        );
      }

      // Check for duplicate key
      const existingField = await this.customerFieldModel.findOne({
        where: {
          organizationId,
          key,
          id: { [require('sequelize').Op.ne]: fieldId },
        },
        transaction,
      });

      if (existingField) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'errors.customers.fieldKeyExists',
        );
      }
    }

    // Validate type-specific requirements
    const finalType = type !== undefined ? type : field.type;
    if (finalType === CustomerFieldType.SELECT) {
      const finalOptions = options !== undefined ? options : field.options;
      if (!finalOptions || finalOptions.length === 0) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.customers.selectNeedsOptions',
        );
      }
    } else if (options !== undefined && options?.length > 0) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.customers.optionsOnlySelect',
      );
    }

    // Update field
    await field.update(
      {
        ...(name !== undefined && { name }),
        ...(key !== undefined && { key }),
        ...(type !== undefined && { type }),
        ...(isRequired !== undefined && { isRequired }),
        ...(defaultValue !== undefined && {
          defaultValue: defaultValue || null,
        }),
        ...(options !== undefined && {
          options: finalType === CustomerFieldType.SELECT ? options : null,
        }),
        ...(validationRules !== undefined && { validationRules }),
        ...(displayOrder !== undefined && { displayOrder }),
        ...(isActive !== undefined && { isActive }),
      },
      { transaction },
    );

    await field.reload({ transaction });

    // Audit log
    await this.auditService.log(
      {
        organizationId,
        userId: updatedByUserId,
        memberId: updatedByMemberId,
        action: AuditAction.EDIT,
        resourceType: AuditResourceType.CUSTOMER_FIELD,
        resourceId: field.id,
        metadata: {
          before,
          after: {
            name: field.name,
            key: field.key,
            type: field.type,
            isRequired: field.isRequired,
            displayOrder: field.displayOrder,
            isActive: field.isActive,
          },
        },
      },
      transaction,
    );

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
