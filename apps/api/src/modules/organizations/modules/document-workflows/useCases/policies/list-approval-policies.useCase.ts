import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Op } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ApprovalPolicy from '../../../../../../database/models/approval-policy.model';
import ApprovalPolicyStep from '../../../../../../database/models/approval-policy-step.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import User from '../../../../../../database/models/user.model';

type Params = {
  organizationId: string;
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
};

type Response = {
  policies: Array<{
    id: string;
    name: string;
    description: string | null;
    isActive: boolean;
    triggerType: string;
    stepsCount: number;
    createdBy: {
      id: string;
      name: string;
    };
    createdAt: string;
    updatedAt: string;
  }>;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

@Injectable()
export class ListApprovalPoliciesUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(ApprovalPolicy)
    private readonly approvalPolicyModel: typeof ApprovalPolicy,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { organizationId, page = 1, limit = 20, search, isActive } = params;

    const offset = (page - 1) * limit;

    const where: any = {
      organizationId,
    };

    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    if (search) {
      where[Op.or] = [
        { name: { [Op.iLike]: `%${search}%` } },
        { description: { [Op.iLike]: `%${search}%` } },
      ];
    }

    const { rows: policies, count: total } =
      await this.approvalPolicyModel.findAndCountAll({
        where,
        include: [
          {
            model: ApprovalPolicyStep,
            as: 'steps',
            attributes: ['id'],
          },
          {
            model: OrganizationMember,
            as: 'createdBy',
            attributes: ['id'],
            include: [
              {
                model: User,
                as: 'user',
                attributes: ['id', 'firstName', 'lastName'],
              },
            ],
          },
        ],
        order: [['createdAt', 'DESC']],
        limit,
        offset,
        transaction,
      });

    return {
      policies: policies.map((policy) => ({
        id: policy.id,
        name: policy.name,
        description: policy.description,
        isActive: policy.isActive,
        triggerType: policy.triggerType,
        stepsCount: policy.steps?.length || 0,
        createdBy: {
          id: policy.createdBy.id,
          name: `${policy.createdBy.user.firstName} ${policy.createdBy.user.lastName}`,
        },
        createdAt: policy.createdAt.toISOString(),
        updatedAt: policy.updatedAt.toISOString(),
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
