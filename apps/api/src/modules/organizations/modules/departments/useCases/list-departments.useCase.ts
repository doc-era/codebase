import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import OrganizationDepartment from '../../../../../database/models/organization-department.model';
import OrganizationMemberDepartment from '../../../../../database/models/organization-member-department.model';
import { Sequelize } from 'sequelize-typescript';

type Params = {
  organizationId: string;
  page?: number;
  limit?: number;
  search?: string;
};

type DepartmentItem = {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  memberCount: number;
  createdAt: Date;
  updatedAt: Date;
};

type Response = {
  departments: DepartmentItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

@Injectable()
export class ListDepartmentsUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationDepartment)
    private readonly organizationDepartmentModel: typeof OrganizationDepartment,
    @InjectModel(OrganizationMemberDepartment)
    private readonly organizationMemberDepartmentModel: typeof OrganizationMemberDepartment,
    private readonly sequelize: Sequelize,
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

    const { organizationId, page = 1, limit = 20, search } = params;

    const whereClause: any = { organizationId };

    if (search) {
      whereClause.name = {
        [Op.iLike]: `%${search}%`,
      };
    }

    const offset = (page - 1) * limit;

    const { rows: departments, count: total } =
      await this.organizationDepartmentModel.findAndCountAll({
        where: whereClause,
        limit,
        offset,
        order: [['name', 'ASC']],
        transaction,
      });

    // Buscar contagem de membros para cada departamento
    const departmentIds = departments.map((d) => d.id);
    const memberCounts = await this.organizationMemberDepartmentModel.findAll({
      where: {
        departmentId: departmentIds,
      },
      attributes: [
        'departmentId',
        [
          this.organizationMemberDepartmentModel.sequelize!.fn(
            'COUNT',
            this.organizationMemberDepartmentModel.sequelize!.col(
              'organization_member_id',
            ),
          ),
          'count',
        ],
      ],
      group: ['departmentId'],
      raw: true,
      transaction,
    });

    const memberCountMap = new Map<string, number>();
    memberCounts.forEach((mc: any) => {
      memberCountMap.set(mc.departmentId, parseInt(mc.count, 10));
    });

    const departmentsWithCount: DepartmentItem[] = departments.map((dept) => ({
      id: dept.id,
      organizationId: dept.organizationId,
      name: dept.name,
      description: dept.description,
      memberCount: memberCountMap.get(dept.id) || 0,
      createdAt: dept.createdAt,
      updatedAt: dept.updatedAt,
    }));

    return {
      departments: departmentsWithCount,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }
}
