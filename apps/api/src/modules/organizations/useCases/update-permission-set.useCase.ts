import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import { isDefaultPermissionSetName } from '../constants/default-permission-sets';
import OrganizationPermissionSetPermission from '../../../database/models/organization-permission-set-permission.model';

type Params = {
  organizationId: string;
  permissionSetId: string;
  name?: string;
  description?: string;
  permissionIds?: string[];
};

type Response = {
  id: string;
  name: string;
  description: string;
};

@Injectable()
export class UpdatePermissionSetUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationPermissionSet)
    private readonly organizationPermissionSetModel: typeof OrganizationPermissionSet,
    @InjectModel(OrganizationPermissionSetPermission)
    private readonly organizationPermissionSetPermissionModel: typeof OrganizationPermissionSetPermission,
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
      permissionSetId,
      name,
      description,
      permissionIds,
    } = params;

    // Find the permission set
    const permissionSet = await this.organizationPermissionSetModel.findOne({
      where: {
        id: permissionSetId,
        organizationId,
      },
      transaction,
    });

    if (!permissionSet) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.invitations.permissionSetNotFound',
      );
    }

    // Default sets are identified by name, so renaming one would make it deletable
    if (
      name !== undefined &&
      name !== permissionSet.name &&
      isDefaultPermissionSetName(permissionSet.name)
    ) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.organizations.permissionSets.cannotRenameDefault',
        { name: permissionSet.name },
      );
    }

    // Check if name already exists (if name is being updated)
    if (name && name !== permissionSet.name) {
      const existing = await this.organizationPermissionSetModel.findOne({
        where: {
          organizationId,
          name,
        },
        transaction,
      });

      if (existing) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.organizations.permissionSets.nameExists',
        );
      }
    }

    // Update basic fields
    if (name !== undefined) {
      permissionSet.name = name;
    }
    if (description !== undefined) {
      permissionSet.description = description;
    }

    await permissionSet.save({ transaction });

    // Update permissions if provided
    if (permissionIds !== undefined) {
      // Delete existing permissions
      await this.organizationPermissionSetPermissionModel.destroy({
        where: {
          permissionSetId: permissionSet.id,
        },
        transaction,
      });

      // Create new associations
      const permissionAssociations = permissionIds.map((permissionId) => ({
        permissionSetId: permissionSet.id,
        permissionId,
      }));

      await this.organizationPermissionSetPermissionModel.bulkCreate(
        permissionAssociations,
        { transaction },
      );
    }

    return {
      id: permissionSet.id,
      name: permissionSet.name,
      description: permissionSet.description,
    };
  }
}
