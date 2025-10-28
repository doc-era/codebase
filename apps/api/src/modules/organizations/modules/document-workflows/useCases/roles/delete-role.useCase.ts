import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction, Op } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import OrganizationRole from '../../../../../../database/models/organization-role.model';
import ApprovalPolicyStep from '../../../../../../database/models/approval-policy-step.model';

type Params = {
  organizationId: string;
  roleId: string;
};

type Response = {
  success: boolean;
  message: string;
};

@Injectable()
export class DeleteRoleUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationRole)
    private readonly organizationRoleModel: typeof OrganizationRole,
    @InjectModel(ApprovalPolicyStep)
    private readonly approvalPolicyStepModel: typeof ApprovalPolicyStep,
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

    const { organizationId, roleId } = params;

    // Find role
    const role = await this.organizationRoleModel.findOne({
      where: {
        id: roleId,
        organizationId,
      },
      transaction,
    });

    if (!role) {
      throw new NotFoundException('Cargo não encontrado');
    }

    // Cannot delete system roles
    if (role.isSystemRole) {
      throw new ForbiddenException(
        'Cargos do sistema não podem ser excluídos. Apenas cargos personalizados podem ser removidos.',
      );
    }

    // Check if role is used in any approval policy steps
    const policyStepsUsingRole = await this.approvalPolicyStepModel.findAll({
      where: {
        approverRoleIds: {
          [Op.contains]: [roleId],
        },
      },
      transaction,
    });

    if (policyStepsUsingRole.length > 0) {
      throw new BadRequestException(
        `Este cargo não pode ser excluído pois está sendo usado em ${policyStepsUsingRole.length} etapa(s) de política(s) de aprovação. Remova o cargo das políticas antes de excluí-lo.`,
      );
    }

    // Soft delete: just mark as inactive
    await role.update(
      {
        isActive: false,
      },
      { transaction },
    );

    return {
      success: true,
      message: 'Cargo excluído com sucesso',
    };
  }
}
