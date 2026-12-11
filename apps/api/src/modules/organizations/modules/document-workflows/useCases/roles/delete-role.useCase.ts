import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction, Op } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { I18nService } from '../../../../../../shared/i18n/i18n.service';
import { Locale } from '@doc-era/i18n';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import OrganizationRole from '../../../../../../database/models/organization-role.model';
import ApprovalPolicyStep from '../../../../../../database/models/approval-policy-step.model';

type Params = {
  organizationId: string;
  roleId: string;
  locale?: Locale;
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
    private readonly i18n: I18nService,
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

    const { organizationId, roleId, locale = 'pt-BR' } = params;

    // Find role
    const role = await this.organizationRoleModel.findOne({
      where: {
        id: roleId,
        organizationId,
      },
      transaction,
    });

    if (!role) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.workflows.roleNotFound',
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
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.workflows.roleInUse',
        { count: policyStepsUsingRole.length },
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
      message: this.i18n.t(locale, 'workflows.api.roleDeleted'),
    };
  }
}
