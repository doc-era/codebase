import {
  Injectable,
  NotFoundException,
  Logger,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Customer from '../../../../../database/models/customer.model';
import { GetCurrentMemberUseCase } from './get-current-member.useCase';

type Params = {
  organizationId: string;
  userId: string;
  query: string;
  limit?: number;
};

type Response = Array<{
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  document: string | null;
  isActive: boolean;
}>;

@Injectable()
export class SearchCustomersUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(SearchCustomersUseCase.name);

  constructor(
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, userId, query, limit = 10 } = params;

    // Verify member belongs to organization
    await this.getCurrentMemberUseCase.execute({
      userId,
      organizationId,
    });

    // Search customers
    const customers = await this.customerModel.findAll({
      where: {
        organizationId,
        [Op.or]: [
          { name: { [Op.iLike]: `%${query}%` } },
          { email: { [Op.iLike]: `%${query}%` } },
          { phone: { [Op.iLike]: `%${query}%` } },
          { document: { [Op.iLike]: `%${query}%` } },
        ],
      },
      limit,
      order: [['name', 'ASC']],
      attributes: [
        'id',
        'name',
        'email',
        'phone',
        'document',
        'isActive',
      ],
    });

    return customers.map((customer) => ({
      id: customer.id,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      document: customer.document,
      isActive: customer.isActive,
    }));
  }
}

