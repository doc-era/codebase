import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ApprovalPolicy, {
  ApprovalPolicyTriggerType,
} from '../../../../../../database/models/approval-policy.model';
import ApprovalPolicyStep from '../../../../../../database/models/approval-policy-step.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import OrganizationRole from '../../../../../../database/models/organization-role.model';
import { DocumentType } from '../../../../../../database/models/document-type.model';

type PolicyStepInput = {
  stepName: string;
  approverRoleIds: string[];
  isRequired?: boolean;
  slaHours?: number;
};

type Params = {
  organizationId: string;
  userId: string;
  name: string;
  description?: string;
  triggerType?: ApprovalPolicyTriggerType;
  documentTypeIds?: string[];
  steps: PolicyStepInput[];
};

type Response = {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  triggerType: ApprovalPolicyTriggerType;
  documentTypes: Array<{
    id: string;
    name: string;
  }>;
  steps: Array<{
    id: string;
    stepOrder: number;
    stepName: string;
    approverRoleIds: string[];
    isRequired: boolean;
    slaHours: number | null;
  }>;
  createdAt: string;
  updatedAt: string;
};

@Injectable()
export class CreateApprovalPolicyUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(ApprovalPolicy)
    private readonly approvalPolicyModel: typeof ApprovalPolicy,
    @InjectModel(ApprovalPolicyStep)
    private readonly approvalPolicyStepModel: typeof ApprovalPolicyStep,
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    @InjectModel(OrganizationRole)
    private readonly organizationRoleModel: typeof OrganizationRole,
    @InjectModel(DocumentType)
    private readonly documentTypeModel: typeof DocumentType,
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

    const {
      organizationId,
      userId,
      name,
      description,
      triggerType,
      documentTypeIds,
      steps,
    } = params;

    // Validate inputs
    if (!name || name.trim().length === 0) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.workflows.policyNameRequired',
      );
    }

    if (!steps || steps.length === 0) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.workflows.policyNeedsStep',
      );
    }

    // Find member creating the policy
    const member = await this.organizationMemberModel.findOne({
      where: {
        userId,
        organizationId,
        isActive: true,
      },
      transaction,
    });

    if (!member) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.workflows.roleMemberNotFound',
      );
    }

    // Validate all roles exist
    const allRoleIds = new Set<string>();
    steps.forEach((step) => {
      if (!step.approverRoleIds || step.approverRoleIds.length === 0) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.workflows.stepNeedsApprover',
          { stepName: step.stepName },
        );
      }
      step.approverRoleIds.forEach((roleId) => allRoleIds.add(roleId));
    });

    const roles = await this.organizationRoleModel.findAll({
      where: {
        id: Array.from(allRoleIds),
        organizationId,
        isActive: true,
      },
      transaction,
    });

    if (roles.length !== allRoleIds.size) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.workflows.approverRolesNotFound',
      );
    }

    // Validate document types if provided
    let documentTypes: DocumentType[] = [];
    if (documentTypeIds && documentTypeIds.length > 0) {
      documentTypes = await this.documentTypeModel.findAll({
        where: {
          id: documentTypeIds,
          organizationId,
        },
        transaction,
      });

      if (documentTypes.length !== documentTypeIds.length) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.workflows.documentTypesNotFound',
        );
      }
    }

    // Create policy
    const policy = await this.approvalPolicyModel.create(
      {
        organizationId,
        name: name.trim(),
        description: description?.trim() || null,
        isActive: true,
        triggerType: triggerType || ApprovalPolicyTriggerType.MANUAL,
        createdByMemberId: member.id,
      },
      { transaction },
    );

    // Associate document types if provided
    if (documentTypeIds && documentTypeIds.length > 0) {
      await policy.$set('documentTypesRelation', documentTypeIds, {
        transaction,
      });
    }

    // Create steps
    const policySteps = await Promise.all(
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

    return {
      id: policy.id,
      name: policy.name,
      description: policy.description,
      isActive: policy.isActive,
      triggerType: policy.triggerType,
      documentTypes: documentTypes.map((dt) => ({
        id: dt.id,
        name: dt.name,
      })),
      steps: policySteps.map((step) => ({
        id: step.id,
        stepOrder: step.stepOrder,
        stepName: step.stepName,
        approverRoleIds: step.approverRoleIds,
        isRequired: step.isRequired,
        slaHours: step.slaHours,
      })),
      createdAt: policy.createdAt.toISOString(),
      updatedAt: policy.updatedAt.toISOString(),
    };
  }
}
