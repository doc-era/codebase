import {
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../database/models/customer.model';
import CustomerDocument from '../../../../../database/models/customer-document.model';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';

type Params = {
  organizationId: string;
  userId: string;
};

type Response = Array<{
  customerId: string;
  customerName: string;
  documentCount: number;
}>;

@Injectable()
export class GetCustomerDocumentStatsUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(GetCustomerDocumentStatsUseCase.name);

  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerDocument)
    private readonly customerDocumentModel: typeof CustomerDocument,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, userId } = params;

    // Verify member belongs to organization
    await this.getCurrentMemberUseCase.execute({
      userId,
      organizationId,
    });

    // Get document counts per customer using raw query
    const stats = await this.customerModel.sequelize?.query(
      `
      SELECT 
        c.id as "customerId",
        c.name as "customerName",
        COUNT(cd.id) as "documentCount"
      FROM customers c
      LEFT JOIN customer_documents cd ON cd.customer_id = c.id
      WHERE c.organization_id = :organizationId
      GROUP BY c.id, c.name
      ORDER BY "documentCount" DESC, c.name ASC
      `,
      {
        replacements: { organizationId },
        type: require('sequelize').QueryTypes.SELECT,
      },
    );

    return (stats as any[]).map((stat: any) => ({
      customerId: stat.customerId,
      customerName: stat.customerName,
      documentCount: parseInt(stat.documentCount, 10),
    }));
  }
}

