import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ApprovalPolicy from '../../../../../../database/models/approval-policy.model';

type Params = {
  organizationId: string;
  policyId: string;
};

type Response = {
  success: boolean;
  message: string;
};

@Injectable()
export class DeleteApprovalPolicyUseCase implements IUseCase<Params, Response> {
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

    const { organizationId, policyId } = params;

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

    // TODO: Check if policy is being used in active workflows
    // For now, just soft delete by marking as inactive
    await policy.update(
      {
        isActive: false,
      },
      { transaction },
    );

    return {
      success: true,
      message: 'Política de aprovação excluída com sucesso',
    };
  }
}
