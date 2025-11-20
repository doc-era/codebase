import {
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../database/models/customer.model';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';

type Params = {
  organizationId: string;
  userId: string;
};

type Response = {
  total: number;
  active: number;
  inactive: number;
  withDocuments: number;
  withoutDocuments: number;
};

@Injectable()
export class GetCustomerStatsUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(GetCustomerStatsUseCase.name);

  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, userId } = params;

    // Verify member belongs to organization
    await this.getCurrentMemberUseCase.execute({
      userId,
      organizationId,
    });

    // Get total count
    const total = await this.customerModel.count({
      where: { organizationId },
    });

    // Get active count
    const active = await this.customerModel.count({
      where: {
        organizationId,
        isActive: true,
      },
    });

    // Get inactive count
    const inactive = await this.customerModel.count({
      where: {
        organizationId,
        isActive: false,
      },
    });

    // Get customers with documents (using raw query for JSONB check)
    const customersWithDocuments = await this.customerModel.sequelize?.query(
      `
      SELECT COUNT(DISTINCT cd.customer_id) as count
      FROM customer_documents cd
      INNER JOIN customers c ON c.id = cd.customer_id
      WHERE c.organization_id = :organizationId
      `,
      {
        replacements: { organizationId },
        type: require('sequelize').QueryTypes.SELECT,
      },
    );

    const withDocuments =
      (customersWithDocuments as any)?.[0]?.count || 0;

    return {
      total,
      active,
      inactive,
      withDocuments: parseInt(withDocuments, 10),
      withoutDocuments: total - parseInt(withDocuments, 10),
    };
  }
}

