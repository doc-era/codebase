import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import OrganizationDepartment from '../../../../../database/models/organization-department.model';

type Params = {
  organizationId: string;
  userId: string;
};

type DepartmentItem = {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type Response = {
  departments: DepartmentItem[];
};

@Injectable()
export class GetCurrentMemberDepartmentsUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, userId } = params;

    // Find the member with their departments
    const member = await this.organizationMemberModel.findOne({
      where: {
        organizationId,
        userId,
        isActive: true,
      },
      include: [
        {
          model: OrganizationDepartment,
          as: 'departments',
          through: { attributes: [] },
        },
      ],
    });

    if (!member) {
      return {
        departments: [],
      };
    }

    const departments: DepartmentItem[] = member.departments.map((dept) => ({
      id: dept.id,
      organizationId: dept.organizationId,
      name: dept.name,
      description: dept.description,
      createdAt: dept.createdAt,
      updatedAt: dept.updatedAt,
    }));

    // Sort by name
    departments.sort((a, b) => a.name.localeCompare(b.name));

    return {
      departments,
    };
  }
}
