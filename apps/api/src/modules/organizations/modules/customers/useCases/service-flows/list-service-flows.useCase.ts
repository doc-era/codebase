import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ServiceFlow from '../../../../../../database/models/service-flow.model';
import { GetCurrentMemberUseCase } from '../get-current-member.useCase';

type Params = {
  organizationId: string;
  userId: string;
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
};

type Response = {
  data: Array<{
    id: string;
    name: string;
    description: string | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
  }>;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

@Injectable()
export class ListServiceFlowsUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(ListServiceFlowsUseCase.name);

  constructor(
    @InjectModel(ServiceFlow)
    private readonly serviceFlowModel: typeof ServiceFlow,
    private readonly getCurrentMemberUseCase: GetCurrentMemberUseCase,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const {
      organizationId,
      userId,
      page = 1,
      limit = 10,
      search,
      isActive,
      sortBy = 'createdAt',
      sortOrder = 'DESC',
    } = params;

    // Verify member exists
    await this.getCurrentMemberUseCase.execute({
      userId,
      organizationId,
    });

    // Build where clause
    const where: any = {
      organizationId,
      deletedAt: null,
    };

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    if (search && search.trim()) {
      where[Op.or] = [
        { name: { [Op.iLike]: `%${search}%` } },
        { description: { [Op.iLike]: `%${search}%` } },
      ];
    }

    // Calculate offset
    const offset = (page - 1) * limit;

    // Determine order
    const order: any = [[sortBy, sortOrder]];

    // Query with pagination
    const { rows, count } = await this.serviceFlowModel.findAndCountAll({
      where,
      order,
      limit,
      offset,
    });

    // Calculate total pages
    const totalPages = Math.ceil(count / limit);

    return {
      data: rows.map((serviceFlow) => ({
        id: serviceFlow.id,
        name: serviceFlow.name,
        description: serviceFlow.description,
        isActive: serviceFlow.isActive,
        createdAt: serviceFlow.createdAt,
        updatedAt: serviceFlow.updatedAt,
      })),
      pagination: {
        page,
        limit,
        total: count,
        totalPages,
      },
    };
  }
}

