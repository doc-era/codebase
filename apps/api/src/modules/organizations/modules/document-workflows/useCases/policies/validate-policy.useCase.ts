import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { I18nService } from '../../../../../../shared/i18n/i18n.service';
import { Locale } from '@doc-era/i18n';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ApprovalPolicy from '../../../../../../database/models/approval-policy.model';
import ApprovalPolicyStep from '../../../../../../database/models/approval-policy-step.model';
import OrganizationRole from '../../../../../../database/models/organization-role.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';

type Params = {
  organizationId: string;
  policyId: string;
  locale?: Locale;
};

type ValidationWarning = {
  stepId: string;
  stepName: string;
  stepOrder: number;
  roleId: string;
  roleName: string;
  message: string;
};

type Response = {
  isValid: boolean;
  warnings: ValidationWarning[];
  summary: {
    totalSteps: number;
    stepsWithWarnings: number;
    rolesWithoutMembers: number;
  };
};

@Injectable()
export class ValidatePolicyUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(ApprovalPolicy)
    private readonly approvalPolicyModel: typeof ApprovalPolicy,
    @InjectModel(OrganizationRole)
    private readonly organizationRoleModel: typeof OrganizationRole,
    private readonly i18n: I18nService,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { organizationId, policyId, locale = 'pt-BR' } = params;

    // Find policy with steps
    const policy = await this.approvalPolicyModel.findOne({
      where: {
        id: policyId,
        organizationId,
      },
      include: [
        {
          model: ApprovalPolicyStep,
          as: 'steps',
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

    const warnings: ValidationWarning[] = [];
    const stepsWithWarningsSet = new Set<string>();
    const rolesWithoutMembersSet = new Set<string>();

    // Check each step
    for (const step of policy.steps || []) {
      // Get all roles for this step
      const roles = await this.organizationRoleModel.findAll({
        where: {
          id: step.approverRoleIds,
          organizationId,
        },
        include: [
          {
            model: OrganizationMember,
            as: 'members',
            where: {
              isActive: true,
            },
            required: false,
          },
        ],
        transaction,
      });

      // Check each role
      for (const role of roles) {
        if (!role.members || role.members.length === 0) {
          warnings.push({
            stepId: step.id,
            stepName: step.stepName,
            stepOrder: step.stepOrder,
            roleId: role.id,
            roleName: role.name,
            message: this.i18n.t(locale, 'workflows.api.roleWithoutMembers', {
              roleName: role.name,
            }),
          });
          stepsWithWarningsSet.add(step.id);
          rolesWithoutMembersSet.add(role.id);
        }
      }

      // Check if any of the roles for this step have members
      const hasAtLeastOneMemberInStep = roles.some(
        (role) => role.members && role.members.length > 0,
      );

      if (
        !hasAtLeastOneMemberInStep &&
        roles.length === step.approverRoleIds.length
      ) {
        // All roles in this step have no members - critical warning
        stepsWithWarningsSet.add(step.id);
      }
    }

    return {
      isValid: warnings.length === 0,
      warnings,
      summary: {
        totalSteps: policy.steps?.length || 0,
        stepsWithWarnings: stepsWithWarningsSet.size,
        rolesWithoutMembers: rolesWithoutMembersSet.size,
      },
    };
  }
}
