import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import CustomerField, {
  CustomerFieldType,
} from '../../../../../database/models/customer-field.model';
import Organization from '../../../../../database/models/organization.model';
import { AuditService } from '../../../../audit/audit.service';
import { AuditAction } from '../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../database/enums/audit-resource-type.enum';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { CustomerFieldCreatedPublisher } from '../events/customer-field-created.publisher';

type Params = {
  organizationId: string;
  name: string;
  key: string;
  type: CustomerFieldType;
  isRequired?: boolean;
  defaultValue?: string;
  options?: string[];
  validationRules?: Record<string, any>;
  displayOrder?: number;
  isActive?: boolean;
  createdByUserId: string;
};

type Response = {
  id: string;
  organizationId: string;
  name: string;
  key: string;
  type: CustomerFieldType;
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
export class CreateCustomerFieldUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(CreateCustomerFieldUseCase.name);

  constructor(
    @InjectModel(CustomerField)
    private readonly customerFieldModel: typeof CustomerField,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    private readonly customerFieldCreatedPublisher: CustomerFieldCreatedPublisher,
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
      name,
      key,
      type,
      isRequired = false,
      defaultValue,
      options,
      validationRules,
      displayOrder = 0,
      isActive = true,
      createdByUserId,
    } = params;

    // Verify organization exists
    const organization = await this.organizationModel.findByPk(organizationId, {
      transaction,
    });
    if (!organization) {
      throw new NotFoundException('Organização não encontrada');
    }

    // Get member ID
    const createdByMemberId = await this.getCurrentMemberUseCase.execute(
      {
        userId: createdByUserId,
        organizationId,
      },
      transaction,
    );

    // Validate key format (lowercase, underscore, no spaces)
    const keyRegex = /^[a-z][a-z0-9_]*$/;
    if (!keyRegex.test(key)) {
      throw new BadRequestException(
        'Key deve começar com letra minúscula e conter apenas letras minúsculas, números e underscores',
      );
    }

    // Check for duplicate key
    const existingField = await this.customerFieldModel.findOne({
      where: {
        organizationId,
        key,
      },
      transaction,
    });

    if (existingField) {
      throw new ConflictException(
        'Já existe um campo com esta key nesta organização',
      );
    }

    // Validate type-specific requirements
    if (type === CustomerFieldType.SELECT) {
      if (!options || options.length === 0) {
        throw new BadRequestException(
          'Campos do tipo select devem ter pelo menos uma opção',
        );
      }
    } else if (options && options.length > 0) {
      throw new BadRequestException(
        'Opções só são permitidas para campos do tipo select',
      );
    }

    // Get max display order (unscoped to avoid ORDER BY conflict with aggregate)
    const maxDisplayOrder = await this.customerFieldModel
      .unscoped()
      .max('displayOrder', {
        where: {
          organizationId,
          deletedAt: null,
          isActive: true,
        },
        transaction,
      });

    const finalDisplayOrder =
      displayOrder !== undefined
        ? displayOrder
        : ((maxDisplayOrder as number) || 0) + 1;

    // Create field
    const field = await this.customerFieldModel.create(
      {
        organizationId,
        name,
        key,
        type,
        isRequired,
        defaultValue: defaultValue || null,
        options: type === CustomerFieldType.SELECT ? options : null,
        validationRules: validationRules || null,
        displayOrder: finalDisplayOrder,
        isActive,
        createdByMemberId,
      },
      { transaction },
    );

    // Audit log
    await this.auditService.log(
      {
        organizationId,
        userId: createdByUserId,
        memberId: createdByMemberId,
        action: AuditAction.CREATE,
        resourceType: AuditResourceType.CUSTOMER_FIELD,
        resourceId: field.id,
        metadata: {
          after: {
            name: field.name,
            key: field.key,
            type: field.type,
            isRequired: field.isRequired,
          },
        },
      },
      transaction,
    );

    // Publish event
    await this.customerFieldCreatedPublisher.execute(
      {
        fieldId: field.id,
        organizationId,
        createdByUserId,
        createdByMemberId,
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
