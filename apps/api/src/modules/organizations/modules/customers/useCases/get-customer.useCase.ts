import type { Locale } from '@doc-era/i18n';
import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../database/models/customer.model';
import { AuditService } from '../../../../audit/audit.service';
import { AuditAction } from '../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../database/enums/audit-resource-type.enum';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';
import { AppException } from '../../../../../shared/i18n/app.exception';

type Params = {
  organizationId: string;
  customerId: string;
  userId: string;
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
export class GetCustomerUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(GetCustomerUseCase.name);

  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    private readonly auditService: AuditService,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, customerId, userId } = params;

    // Get member ID from user ID
    const memberId = await this.getCurrentMemberUseCase.execute({
      userId,
      organizationId,
    });

    // Find customer
    const customer = await this.customerModel.findOne({
      where: {
        id: customerId,
        organizationId,
      },
    });

    if (!customer) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.customers.notFound');
    }

    // Audit log
    await this.auditService.log({
      organizationId,
      userId,
      memberId,
      action: AuditAction.VIEW,
      resourceType: AuditResourceType.CUSTOMER,
      resourceId: customer.id,
    });

    return {
      id: customer.id,
      organizationId: customer.organizationId,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      document: customer.document,
      isActive: customer.isActive,
      metadata: customer.metadata,
      folderId: customer.folderId,
      language: customer.language,
      createdAt: customer.createdAt,
      updatedAt: customer.updatedAt,
    };
  }
}
