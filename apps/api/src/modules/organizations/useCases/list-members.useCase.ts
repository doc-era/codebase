import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import OrganizationMember from '../../../database/models/organization-member.model';
import User from '../../../database/models/user.model';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';

type Params = {
  organizationId: string;
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  permissionSetId?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
};

type MemberData = {
  id: string;
  userId: string;
  organizationId: string;
  biometricVerificationId: string | null;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  permissionSets: Array<{
    id: string;
    name: string;
    description: string;
  }>;
  isActive: boolean;
  joinedAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

type Response = {
  data: MemberData[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

@Injectable()
export class ListMembersUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
  ) {}

  public async execute(params: Params): Promise<Response> {
    const {
      organizationId,
      page = 1,
      limit = 10,
      search,
      isActive,
      permissionSetId,
      sortBy = 'joinedAt',
      sortOrder = 'DESC',
    } = params;

    // Build where clause for member
    const memberWhere: any = { organizationId };

    if (isActive !== undefined) {
      memberWhere.isActive = isActive;
    }

    // Build where clause for user search
    let userWhere: any = undefined;

    if (search && search.trim()) {
      userWhere = {
        [Op.or]: [
          { firstName: { [Op.iLike]: `%${search}%` } },
          { lastName: { [Op.iLike]: `%${search}%` } },
          { email: { [Op.iLike]: `%${search}%` } },
        ],
      };
    }

    // Build include for permission set filter
    const permissionSetInclude: any = {
      model: OrganizationPermissionSet,
      as: 'permissionSets',
      through: { attributes: [] },
    };

    if (permissionSetId) {
      permissionSetInclude.where = { id: permissionSetId };
      permissionSetInclude.required = true; // Inner join when filtering
    }

    // Calculate offset
    const offset = (page - 1) * limit;

    // Determine order clause
    let order: any;
    if (sortBy === 'firstName' || sortBy === 'lastName' || sortBy === 'email') {
      // Order by User fields
      order = [[{ model: User, as: 'user' }, sortBy, sortOrder]];
    } else {
      // Order by Member fields
      order = [[sortBy, sortOrder]];
    }

    // Query with pagination
    const { rows, count } = await this.memberModel.findAndCountAll({
      where: memberWhere,
      include: [
        {
          model: User,
          as: 'user',
          attributes: ['id', 'firstName', 'lastName', 'email'],
          where: userWhere,
        },
        permissionSetInclude,
      ],
      order,
      limit,
      offset,
      distinct: true, // For correct count with joins
    });

    // Calculate total pages
    const totalPages = Math.ceil(count / limit);

    return {
      data: rows.map((member) => ({
        id: member.id,
        userId: member.userId,
        organizationId: member.organizationId,
        biometricVerificationId: member.biometricVerificationId,
        user: {
          id: member.user.id,
          firstName: member.user.firstName,
          lastName: member.user.lastName,
          email: member.user.email,
        },
        permissionSets: member.permissionSets.map((set) => ({
          id: set.id,
          name: set.name,
          description: set.description,
        })),
        isActive: member.isActive,
        joinedAt: member.joinedAt,
        createdAt: member.createdAt,
        updatedAt: member.updatedAt,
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
