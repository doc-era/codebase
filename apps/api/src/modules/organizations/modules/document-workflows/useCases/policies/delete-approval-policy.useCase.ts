import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { I18nService } from '../../../../../../shared/i18n/i18n.service';
import { Locale } from '@doc-era/i18n';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import ApprovalPolicy from '../../../../../../database/models/approval-policy.model';

type Params = {
  organizationId: string;
  policyId: string;
  locale?: Locale;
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

    const { organizationId, policyId, locale = 'pt-BR' } = params;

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
      message: this.i18n.t(locale, 'workflows.api.policyDeleted'),
    };
  }
}
