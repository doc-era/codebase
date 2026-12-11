import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { I18nService } from '../../../../../../shared/i18n/i18n.service';
import { Locale } from '@doc-era/i18n';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import OrganizationMemberRole from '../../../../../../database/models/organization-member-role.model';

type Params = {
  organizationId: string;
  memberId: string;
  roleId: string;
  locale?: Locale;
};

type Response = {
  success: boolean;
  message: string;
};

@Injectable()
export class RemoveRoleFromMemberUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    @InjectModel(OrganizationMemberRole)
    private readonly organizationMemberRoleModel: typeof OrganizationMemberRole,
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

    const { organizationId, memberId, roleId, locale = 'pt-BR' } = params;

    // Verify member exists
    const member = await this.organizationMemberModel.findOne({
      where: {
        id: memberId,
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

    // Find and delete the role assignment
    const deletedCount = await this.organizationMemberRoleModel.destroy({
      where: {
        organizationMemberId: memberId,
        organizationRoleId: roleId,
      },
      transaction,
    });

    if (deletedCount === 0) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.workflows.roleAssignmentNotFound',
      );
    }

    return {
      success: true,
      message: this.i18n.t(locale, 'workflows.api.roleRemovedFromMember'),
    };
  }
}
