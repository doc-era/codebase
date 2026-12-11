import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { I18nService } from '../../../../../../shared/i18n/i18n.service';
import { Locale } from '@doc-era/i18n';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import OrganizationRole from '../../../../../../database/models/organization-role.model';
import OrganizationMemberRole from '../../../../../../database/models/organization-member-role.model';

type Params = {
  organizationId: string;
  memberId: string;
  roleIds: string[];
  assignedByUserId: string;
  locale?: Locale;
};

type Response = {
  success: boolean;
  assignedRoles: Array<{
    id: string;
    name: string;
    description: string | null;
  }>;
  message: string;
};

@Injectable()
export class AssignRoleToMemberUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationMember)
    private readonly organizationMemberModel: typeof OrganizationMember,
    @InjectModel(OrganizationRole)
    private readonly organizationRoleModel: typeof OrganizationRole,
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

    const {
      organizationId,
      memberId,
      roleIds,
      assignedByUserId,
      locale = 'pt-BR',
    } = params;

    // Validate roleIds
    if (!roleIds || roleIds.length === 0) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.workflows.assignRoleRequired',
      );
    }

    // Find target member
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

    // Find member who is assigning (for tracking)
    const assigningMember = await this.organizationMemberModel.findOne({
      where: {
        userId: assignedByUserId,
        organizationId,
        isActive: true,
      },
      transaction,
    });

    if (!assigningMember) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.workflows.assignerNotFound',
      );
    }

    // Find all roles
    const roles = await this.organizationRoleModel.findAll({
      where: {
        id: roleIds,
        organizationId,
        isActive: true,
      },
      transaction,
    });

    if (roles.length !== roleIds.length) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.workflows.assignRolesNotFound',
      );
    }

    // Get existing role assignments
    const existingAssignments = await this.organizationMemberRoleModel.findAll({
      where: {
        organizationMemberId: memberId,
        organizationRoleId: roleIds,
      },
      transaction,
    });

    const existingRoleIds = new Set(
      existingAssignments.map((a) => a.organizationRoleId),
    );

    // Filter out roles that are already assigned
    const rolesToAssign = roles.filter((role) => !existingRoleIds.has(role.id));

    // Create new assignments
    const newAssignments = rolesToAssign.map((role) => ({
      organizationMemberId: memberId,
      organizationRoleId: role.id,
      assignedByMemberId: assigningMember.id,
      assignedAt: new Date(),
    }));

    if (newAssignments.length > 0) {
      await this.organizationMemberRoleModel.bulkCreate(newAssignments, {
        transaction,
      });
    }

    return {
      success: true,
      assignedRoles: roles.map((role) => ({
        id: role.id,
        name: role.name,
        description: role.description,
      })),
      message:
        newAssignments.length > 0
          ? this.i18n.t(locale, 'workflows.api.rolesAssigned', {
              count: newAssignments.length,
            })
          : this.i18n.t(locale, 'workflows.api.rolesAlreadyAssigned'),
    };
  }
}
