import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ApprovalPolicy from '../../../../../../database/models/approval-policy.model';
import ApprovalPolicyStep from '../../../../../../database/models/approval-policy-step.model';
import OrganizationRole from '../../../../../../database/models/organization-role.model';

type PolicyStepInput = {
  stepName: string;
  approverRoleIds: string[];
  isRequired?: boolean;
  slaHours?: number;
};

type Params = {
  organizationId: string;
  policyId: string;
  steps: PolicyStepInput[];
};

type Response = {
  id: string;
  steps: Array<{
    id: string;
    stepOrder: number;
    stepName: string;
    approverRoleIds: string[];
    isRequired: boolean;
    slaHours: number | null;
  }>;
  updatedAt: string;
};

@Injectable()
export class UpdateApprovalPolicyStepsUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(ApprovalPolicy)
    private readonly approvalPolicyModel: typeof ApprovalPolicy,
    @InjectModel(ApprovalPolicyStep)
    private readonly approvalPolicyStepModel: typeof ApprovalPolicyStep,
    @InjectModel(OrganizationRole)
    private readonly organizationRoleModel: typeof OrganizationRole,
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

    const { organizationId, policyId, steps } = params;

    // Find policy
    const policy = await this.approvalPolicyModel.findOne({
      where: {
        id: policyId,
        organizationId,
      },
      transaction,
    });

    if (!policy) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.workflows.policyNotFound',
      );
    }

    // TODO: Add validation to check if there are any active approval workflows using this policy
    // When ApprovalWorkflow model is implemented, add:
    // const activeWorkflows = await this.approvalWorkflowModel.count({
    //   where: {
    //     policyId,
    //     status: ['pending', 'in_progress']
    //   },
    //   transaction,
    // });
    // if (activeWorkflows > 0) {
    //   throw new BadRequestException(
    //     'Não é possível atualizar etapas de uma política com aprovações em andamento'
    //   );
    // }

    // Validate all role IDs exist
    const allRoleIds = [
      ...new Set(steps.flatMap((step) => step.approverRoleIds)),
    ];

    if (allRoleIds.length > 0) {
      const existingRoles = await this.organizationRoleModel.findAll({
        where: {
          id: allRoleIds,
          organizationId,
        },
        attributes: ['id'],
        transaction,
      });

      const existingRoleIds = new Set(existingRoles.map((role) => role.id));
      const missingRoleIds = allRoleIds.filter(
        (id) => !existingRoleIds.has(id),
      );

      if (missingRoleIds.length > 0) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.workflows.rolesNotFound',
          { ids: missingRoleIds.join(', ') },
        );
      }
    }

    // Delete existing steps
    await this.approvalPolicyStepModel.destroy({
      where: {
        approvalPolicyId: policyId,
      },
      transaction,
    });

    // Create new steps
    const newSteps = await Promise.all(
      steps.map((step, index) =>
        this.approvalPolicyStepModel.create(
          {
            approvalPolicyId: policy.id,
            stepOrder: index + 1,
            stepName: step.stepName.trim(),
            approverRoleIds: step.approverRoleIds,
            isRequired: step.isRequired !== false, // Default to true
            slaHours: step.slaHours || null,
          },
          { transaction },
        ),
      ),
    );

    // Update policy's updatedAt timestamp
    await policy.update({}, { transaction });

    return {
      id: policy.id,
      steps: newSteps.map((step) => ({
        id: step.id,
        stepOrder: step.stepOrder,
        stepName: step.stepName,
        approverRoleIds: step.approverRoleIds,
        isRequired: step.isRequired,
        slaHours: step.slaHours,
      })),
      updatedAt: policy.updatedAt.toISOString(),
    };
  }
}
