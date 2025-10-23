import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import Organization from '../../../../../database/models/organization.model';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import Subscription from '../../../../../database/models/subscription.model';
import Product from '../../../../../database/models/product.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
  isActive?: boolean;
};

type OrganizationData = {
  id: string;
  name: string;
  isActive: boolean;
  memberCount: number;
  subscription?: {
    id: string;
    status: string;
    product: {
      id: string;
      name: string;
    };
  };
  createdAt: Date;
  updatedAt: Date;
};

type Response = {
  data: OrganizationData[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

@Injectable()
export class ListOrganizationsUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const {
      page = 1,
      limit = 10,
      search,
      sortBy = 'createdAt',
      sortOrder = 'DESC',
      isActive,
    } = params;

    // Build where clause
    const where: any = {};

    // Search filter (name)
    if (search && search.trim()) {
      where.name = { [Op.iLike]: `%${search}%` };
    }

    // Status filter
    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    // Calculate offset
    const offset = (page - 1) * limit;

    // Build order clause
    const order: any = [[sortBy, sortOrder]];

    // Query with pagination
    const { rows, count } = await this.organizationModel.findAndCountAll({
      where,
      order,
      limit,
      offset,
      include: [
        {
          model: Subscription,
          as: 'subscription',
          include: [
            {
              model: Product,
              as: 'products',
              attributes: ['id', 'name'],
              through: { attributes: [] },
            },
          ],
          required: false,
        },
      ],
    });

    // Get member counts for each organization
    const organizationIds = rows.map((org) => org.id);
    const memberCounts = await this.organizationMemberModel.findAll({
      attributes: [
        'organizationId',
        [
          this.organizationMemberModel.sequelize.fn(
            'COUNT',
            this.organizationMemberModel.sequelize.col('id'),
          ),
          'count',
        ],
      ],
      where: {
        organizationId: { [Op.in]: organizationIds },
      },
      group: ['organizationId'],
      raw: true,
    });

    // Create a map of organizationId to member count
    const memberCountMap = new Map();
    memberCounts.forEach((item: any) => {
      memberCountMap.set(item.organizationId, parseInt(item.count));
    });

    // Calculate total pages
    const totalPages = Math.ceil(count / limit);

    return {
      data: rows.map((organization) => ({
        id: organization.id,
        name: organization.name,
        isActive: organization.isActive,
        memberCount: memberCountMap.get(organization.id) || 0,
        subscription: organization.subscription
          ? {
              id: organization.subscription.id,
              status: organization.subscription.status,
              product: organization.subscription.products?.[0]
                ? {
                    id: organization.subscription.products[0].id,
                    name: organization.subscription.products[0].name,
                  }
                : undefined,
            }
          : undefined,
        createdAt: organization.createdAt,
        updatedAt: organization.updatedAt,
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
