import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import OrganizationPermissionSetPermission from '../../../database/models/organization-permission-set-permission.model';

type Params = {
  organizationId: string;
  name: string;
  description: string;
  permissionIds: string[];
};

type Response = {
  id: string;
  name: string;
  description: string;
};

@Injectable()
export class CreatePermissionSetUseCase implements IUseCase<Params, Response> {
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

    const { organizationId, name, description, permissionIds } = params;

    // Check if name already exists for this organization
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

    // Create permission set
    const permissionSet = await this.organizationPermissionSetModel.create(
      {
        organizationId,
        name,
        description,
        isActive: true,
      },
      { transaction },
    );

    // Associate permissions (filter out duplicates)
    const uniquePermissionIds = [...new Set(permissionIds)];
    const permissionAssociations = uniquePermissionIds.map((permissionId) => ({
      permissionSetId: permissionSet.id,
      permissionId,
    }));

    await this.organizationPermissionSetPermissionModel.bulkCreate(
      permissionAssociations,
      { transaction },
    );

    return {
      id: permissionSet.id,
      name: permissionSet.name,
      description: permissionSet.description,
    };
  }
}
