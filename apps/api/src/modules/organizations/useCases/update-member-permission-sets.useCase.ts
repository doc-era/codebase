import { Injectable, Logger, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import OrganizationMember from '../../../database/models/organization-member.model';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import OrganizationMemberPermissionSet from '../../../database/models/organization-member-permission-set.model';

type Params = {
  organizationId: string;
  memberId: string;
  permissionSetIds: string[];
};

type Response = {
  id: string;
  permissionSets: Array<{
    id: string;
    name: string;
    description: string;
  }>;
};

@Injectable()
export class UpdateMemberPermissionSetsUseCase
  implements IUseCase<Params, Response>
{
  private readonly logger = new Logger(UpdateMemberPermissionSetsUseCase.name);

  constructor(
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    @InjectModel(OrganizationPermissionSet)
    private readonly permissionSetModel: typeof OrganizationPermissionSet,
    @InjectModel(OrganizationMemberPermissionSet)
    private readonly memberPermissionSetModel: typeof OrganizationMemberPermissionSet,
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

    const { organizationId, memberId, permissionSetIds } = params;

    // Find member
    const member = await this.memberModel.findOne({
      where: {
        id: memberId,
        organizationId,
      },
      transaction,
    });

    if (!member) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.organizations.memberNotFound',
      );
    }

    // Validate all permission sets exist and belong to this organization
    const permissionSets = await this.permissionSetModel.findAll({
      where: {
        id: permissionSetIds,
        organizationId,
      },
      transaction,
    });
    const uniquePermissionSetIds = [...new Set(permissionSetIds)];

    if (permissionSets.length !== uniquePermissionSetIds.length) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.organizations.permissionSets.someNotFound',
      );
    }

    // Delete existing permission sets
    await this.memberPermissionSetModel.destroy({
      where: { memberId },
      transaction,
    });

    // Create new permission set assignments
    await this.memberPermissionSetModel.bulkCreate(
      uniquePermissionSetIds.map((permissionSetId) => ({
        memberId,
        permissionSetId,
      })),
      { transaction },
    );

    return {
      id: member.id,
      permissionSets: permissionSets.map((set) => ({
        id: set.id,
        name: set.name,
        description: set.description,
      })),
    };
  }
}
