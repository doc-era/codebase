import type { Locale } from '@doc-era/i18n';
import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../database/models/customer.model';
import { AuditService } from '../../../../audit/audit.service';
import { AuditAction } from '../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../database/enums/audit-resource-type.enum';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { CustomerFieldValidationService } from '../services/customer-field-validation.service';
import { CustomerUpdatedPublisher } from '../events/customer-updated.publisher';
import { AppException } from '../../../../../shared/i18n/app.exception';

type Params = {
  organizationId: string;
  customerId: string;
  name?: string;
  email?: string;
  phone?: string;
  document?: string;
  isActive?: boolean;
  metadata?: Record<string, any>;
  /** null = back to the organization's default; omitted = unchanged. */
  language?: Locale | null;
  updatedByUserId: string;
};

type Response = {
  id: string;
  organizationId: string;
  name: string;
  email: string | null;
  phone: string | null;
  document: string | null;
  isActive: boolean;
  metadata: Record<string, any>;
  language: Locale | null;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class UpdateCustomerUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(UpdateCustomerUseCase.name);

  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    private readonly customerFieldValidationService: CustomerFieldValidationService,
    private readonly customerUpdatedPublisher: CustomerUpdatedPublisher,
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
      customerId,
      name,
      email,
      phone,
      document,
      isActive,
      metadata,
      language,
      updatedByUserId,
    } = params;

    // Get member ID from user ID
    const updatedByMemberId = await this.getCurrentMemberUseCase.execute(
      {
        userId: updatedByUserId,
        organizationId,
      },
      transaction,
    );

    // Find customer
    const customer = await this.customerModel.findOne({
      where: {
        id: customerId,
        organizationId,
      },
      transaction,
    });

    if (!customer) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.customers.notFound');
    }

    const before = {
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      document: customer.document,
      isActive: customer.isActive,
      metadata: customer.metadata,
      language: customer.language,
    };

    // Check for duplicate email if changing email
    if (email !== undefined && email !== customer.email) {
      const existingCustomerWithEmail = await this.customerModel.findOne({
        where: {
          organizationId,
          email,
          id: { [require('sequelize').Op.ne]: customerId },
        },
        transaction,
      });

      if (existingCustomerWithEmail) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'errors.customers.emailExists',
        );
      }
    }

    // Check for duplicate document if changing document
    if (document !== undefined && document !== customer.document) {
      const existingCustomerWithDocument = await this.customerModel.findOne({
        where: {
          organizationId,
          document,
          id: { [require('sequelize').Op.ne]: customerId },
        },
        transaction,
      });

      if (existingCustomerWithDocument) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'errors.customers.documentExists',
        );
      }
    }

    // Merge metadata if updating
    const finalMetadata =
      metadata !== undefined
        ? { ...customer.metadata, ...metadata }
        : customer.metadata;

    // Validate dynamic fields
    if (finalMetadata && Object.keys(finalMetadata).length > 0) {
      await this.customerFieldValidationService.validateMetadata(
        organizationId,
        finalMetadata,
      );
    }

    // Update customer
    await customer.update(
      {
        ...(name !== undefined && { name }),
        ...(email !== undefined && { email: email || null }),
        ...(phone !== undefined && { phone: phone || null }),
        ...(document !== undefined && { document: document || null }),
        ...(isActive !== undefined && { isActive }),
        ...(metadata !== undefined && { metadata: finalMetadata }),
        ...(language !== undefined && { language }),
      },
      { transaction },
    );

    await customer.reload({ transaction });

    // Audit log
    await this.auditService.log(
      {
        organizationId,
        userId: updatedByUserId,
        memberId: updatedByMemberId,
        action: AuditAction.EDIT,
        resourceType: AuditResourceType.CUSTOMER,
        resourceId: customer.id,
        metadata: {
          before,
          after: {
            name: customer.name,
            email: customer.email,
            phone: customer.phone,
            document: customer.document,
            isActive: customer.isActive,
            metadata: customer.metadata,
            language: customer.language,
          },
        },
      },
      transaction,
    );

    // Publish event
    await this.customerUpdatedPublisher.execute(
      {
        customerId: customer.id,
        organizationId,
        updatedByUserId,
        updatedByMemberId,
      },
      transaction,
    );

    return {
      id: customer.id,
      organizationId: customer.organizationId,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      document: customer.document,
      isActive: customer.isActive,
      metadata: customer.metadata,
      language: customer.language,
      createdAt: customer.createdAt,
      updatedAt: customer.updatedAt,
    };
  }
}
