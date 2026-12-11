import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import OrganizationDepartment from '../../../../../database/models/organization-department.model';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import User from '../../../../../database/models/user.model';

type Params = {
  organizationId: string;
  departmentId: string;
};

type MemberItem = {
  id: string;
  userId: string;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  };
};

type Response = {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  members: MemberItem[];
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class GetDepartmentUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationDepartment)
    private readonly organizationDepartmentModel: typeof OrganizationDepartment,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const { organizationId, departmentId } = params;

    const department = await this.organizationDepartmentModel.findOne({
      where: {
        id: departmentId,
        organizationId,
      },
      include: [
        {
          model: OrganizationMember,
          as: 'members',
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'email', 'firstName', 'lastName'],
            },
          ],
        },
      ],
    });

    if (!department) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.organizations.departments.notFound',
      );
    }

    const members: MemberItem[] = department.members.map((member) => ({
      id: member.id,
      userId: member.userId,
      user: {
        id: member.user.id,
        email: member.user.email,
        firstName: member.user.firstName,
        lastName: member.user.lastName,
      },
    }));

    return {
      id: department.id,
      organizationId: department.organizationId,
      name: department.name,
      description: department.description,
      members,
      createdAt: department.createdAt,
      updatedAt: department.updatedAt,
    };
  }
}
