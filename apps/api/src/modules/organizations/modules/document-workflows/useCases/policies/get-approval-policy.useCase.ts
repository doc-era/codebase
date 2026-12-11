import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ApprovalPolicy from '../../../../../../database/models/approval-policy.model';
import ApprovalPolicyStep from '../../../../../../database/models/approval-policy-step.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import OrganizationRole from '../../../../../../database/models/organization-role.model';
import User from '../../../../../../database/models/user.model';
import { DocumentType } from '../../../../../../database/models/document-type.model';

type Params = {
  organizationId: string;
  policyId: string;
};

type Response = {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  triggerType: string;
  documentTypes: Array<{
    id: string;
    name: string;
  }>;
  steps: Array<{
    id: string;
    stepOrder: number;
    stepName: string;
    approverRoleIds: string[];
    approverRoles: Array<{
      id: string;
      name: string;
      description: string | null;
      isSystemRole: boolean;
    }>;
    isRequired: boolean;
    slaHours: number | null;
  }>;
  createdBy: {
    id: string;
    name: string;
    email: string;
  };
  createdAt: string;
  updatedAt: string;
};

@Injectable()
export class GetApprovalPolicyUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(ApprovalPolicy)
    private readonly approvalPolicyModel: typeof ApprovalPolicy,
    @InjectModel(OrganizationRole)
    private readonly organizationRoleModel: typeof OrganizationRole,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { organizationId, policyId } = params;

    const policy = await this.approvalPolicyModel.findOne({
      where: {
        id: policyId,
        organizationId,
      },
      include: [
        {
          model: ApprovalPolicyStep,
          as: 'steps',
          order: [['stepOrder', 'ASC']],
        },
        {
          model: OrganizationMember,
          as: 'createdBy',
          include: [
            {
              model: User,
              as: 'user',
              attributes: ['id', 'firstName', 'lastName', 'email'],
            },
          ],
        },
        {
          model: DocumentType,
          as: 'documentTypesRelation',
          attributes: ['id', 'name'],
          through: { attributes: [] },
          required: false,
        },
      ],
      transaction,
    });

    if (!policy) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.workflows.policyNotFound',
      );
    }

    // Sort steps manually in case include order doesn't work
    const sortedSteps = (policy.steps || []).sort(
      (a, b) => a.stepOrder - b.stepOrder,
    );

    // Get all unique role IDs from all steps
    const allRoleIds = [
      ...new Set(sortedSteps.flatMap((step) => step.approverRoleIds || [])),
    ];

    // Fetch all roles at once for efficiency
    const roles = await this.organizationRoleModel.findAll({
      where: {
        id: allRoleIds,
        organizationId,
      },
      attributes: ['id', 'name', 'description', 'isSystemRole'],
      transaction,
    });

    // Create a map for quick lookup
    const rolesMap = new Map(roles.map((role) => [role.id, role]));

    // Map steps with their approver roles
    const stepsWithRoles = sortedSteps.map((step) => ({
      id: step.id,
      stepOrder: step.stepOrder,
      stepName: step.stepName,
      approverRoleIds: step.approverRoleIds,
      approverRoles: (step.approverRoleIds || [])
        .map((roleId) => {
          const role = rolesMap.get(roleId);
          if (!role) return null;
          return {
            id: role.id,
            name: role.name,
            description: role.description,
            isSystemRole: role.isSystemRole,
          };
        })
        .filter((role) => role !== null),
      isRequired: step.isRequired,
      slaHours: step.slaHours,
    }));

    return {
      id: policy.id,
      name: policy.name,
      description: policy.description,
      isActive: policy.isActive,
      triggerType: policy.triggerType,
      documentTypes: (policy.documentTypesRelation || []).map((dt) => ({
        id: dt.id,
        name: dt.name,
      })),
      steps: stepsWithRoles,
      createdBy: {
        id: policy.createdBy.id,
        name: `${policy.createdBy.user.firstName} ${policy.createdBy.user.lastName}`,
        email: policy.createdBy.user.email,
      },
      createdAt: policy.createdAt.toISOString(),
      updatedAt: policy.updatedAt.toISOString(),
    };
  }
}
