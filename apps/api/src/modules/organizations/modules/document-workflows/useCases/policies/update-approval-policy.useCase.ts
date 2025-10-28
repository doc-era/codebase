import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ApprovalPolicy, {
  ApprovalPolicyTriggerType,
} from '../../../../../../database/models/approval-policy.model';

type Params = {
  organizationId: string;
  policyId: string;
  name?: string;
  description?: string;
  isActive?: boolean;
  triggerType?: ApprovalPolicyTriggerType;
  documentTypes?: string[];
};

type Response = {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  triggerType: ApprovalPolicyTriggerType;
  documentTypes: string[] | null;
  updatedAt: string;
};

@Injectable()
export class UpdateApprovalPolicyUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(ApprovalPolicy)
    private readonly approvalPolicyModel: typeof ApprovalPolicy,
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
      policyId,
      name,
      description,
      isActive,
      triggerType,
      documentTypes,
    } = params;

    // Find policy
    const policy = await this.approvalPolicyModel.findOne({
      where: {
        id: policyId,
        organizationId,
      },
      transaction,
    });

    if (!policy) {
      throw new NotFoundException('Política de aprovação não encontrada');
    }

    // Validate name if provided
    if (name !== undefined && name.trim().length === 0) {
      throw new BadRequestException('Nome da política não pode ser vazio');
    }

    // Update policy metadata (not steps - steps have separate use cases)
    await policy.update(
      {
        ...(name !== undefined && { name: name.trim() }),
        ...(description !== undefined && {
          description: description?.trim() || null,
        }),
        ...(isActive !== undefined && { isActive }),
        ...(triggerType !== undefined && { triggerType }),
        ...(documentTypes !== undefined && { documentTypes }),
      },
      { transaction },
    );

    return {
      id: policy.id,
      name: policy.name,
      description: policy.description,
      isActive: policy.isActive,
      triggerType: policy.triggerType,
      documentTypes: policy.documentTypes,
      updatedAt: policy.updatedAt.toISOString(),
    };
  }
}
