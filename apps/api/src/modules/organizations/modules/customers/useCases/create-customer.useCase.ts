import type { Locale } from '@doc-era/i18n';
import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../database/models/customer.model';
import Organization from '../../../../../database/models/organization.model';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import CustomerField from '../../../../../database/models/customer-field.model';
import { AuditService } from '../../../../audit/audit.service';
import { AuditAction } from '../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../database/enums/audit-resource-type.enum';
import { CustomerFieldValidationService } from '../services/customer-field-validation.service';
import { CustomerCreatedPublisher } from '../events/customer-created.publisher';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { EnsureCustomerFolderUseCase } from './folders/ensure-customer-folder.useCase';
import { AppException } from '../../../../../shared/i18n/app.exception';

type Params = {
  organizationId: string;
  name: string;
  email?: string;
  phone?: string;
  document?: string;
  isActive?: boolean;
  metadata?: Record<string, any>;
  /** null/omitted = the organization's default. */
  language?: Locale | null;
  createdByUserId: string;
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
  folderId: string | null;
  language: Locale | null;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class CreateCustomerUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(CreateCustomerUseCase.name);

  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    @InjectModel(CustomerField)
    private readonly customerFieldModel: typeof CustomerField,
    private readonly sequelize: Sequelize,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
    private readonly customerFieldValidationService: CustomerFieldValidationService,
    private readonly customerCreatedPublisher: CustomerCreatedPublisher,
    private readonly ensureCustomerFolderUseCase: EnsureCustomerFolderUseCase,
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
      email,
      phone,
      document,
      isActive = true,
      metadata = {},
      language = null,
      createdByUserId,
    } = params;

    // Verify organization exists
    const organization = await this.organizationModel.findByPk(organizationId, {
      transaction,
    });
    if (!organization) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.portal.requests.organizationNotFound',
      );
    }

    // Get member ID from user ID
    const createdByMemberId = await this.getCurrentMemberUseCase.execute(
      {
        userId: createdByUserId,
        organizationId,
      },
      transaction,
    );

    // Check for duplicate email if provided
    if (email) {
      const existingCustomerWithEmail = await this.customerModel.findOne({
        where: {
          organizationId,
          email,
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

    // Check for duplicate document if provided
    if (document) {
      const existingCustomerWithDocument = await this.customerModel.findOne({
        where: {
          organizationId,
          document,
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

    // Validate dynamic fields
    if (metadata && Object.keys(metadata).length > 0) {
      await this.customerFieldValidationService.validateMetadata(
        organizationId,
        metadata,
      );
    }

    // Create customer
    const customer = await this.customerModel.create(
      {
        organizationId,
        name,
        email: email || null,
        phone: phone || null,
        document: document || null,
        isActive,
        metadata,
        language,
        createdByMemberId,
      },
      { transaction },
    );

    // Client folder (no-op when the organization has the option off)
    const folderId = await this.ensureCustomerFolderUseCase.execute(
      {
        organizationId,
        customerId: customer.id,
        creator: { userId: createdByUserId },
      },
      transaction,
    );

    // Audit log
    await this.auditService.log(
      {
        organizationId,
        userId: createdByUserId,
        memberId: createdByMemberId,
        action: AuditAction.CREATE,
        resourceType: AuditResourceType.CUSTOMER,
        resourceId: customer.id,
        metadata: {
          after: {
            name: customer.name,
            email: customer.email,
            phone: customer.phone,
            document: customer.document,
            isActive: customer.isActive,
          },
        },
      },
      transaction,
    );

    // Publish event
    await this.customerCreatedPublisher.execute(
      {
        customerId: customer.id,
        organizationId,
        createdByUserId,
        createdByMemberId,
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
      folderId,
      language: customer.language,
      createdAt: customer.createdAt,
      updatedAt: customer.updatedAt,
    };
  }
}
