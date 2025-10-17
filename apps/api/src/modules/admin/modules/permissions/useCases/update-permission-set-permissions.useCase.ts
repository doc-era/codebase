import { Injectable, NotFoundException } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { InjectModel } from '@nestjs/sequelize';
import { AdminPermissionSet } from '../../../../../database/models/admin-permission-set.model';
import { AdminPermission } from '../../../../../database/models/admin-permission.model';
import { AdminPermissionSetPermission } from '../../../../../database/models/admin-permission-set-permission.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  permissionSetId: string;
  permissionIds: string[];
};

type Response = {
  id: string;
  name: string;
  permissions: {
    id: string;
    name: string;
  }[];
};

@Injectable()
export class UpdatePermissionSetPermissionsUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    private readonly sequelize: Sequelize,
    @InjectModel(AdminPermissionSet)
    private readonly permissionSetModel: typeof AdminPermissionSet,
    @InjectModel(AdminPermission)
    private readonly permissionModel: typeof AdminPermission,
    @InjectModel(AdminPermissionSetPermission)
    private readonly permissionSetPermissionModel: typeof AdminPermissionSetPermission,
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

    const { permissionSetId, permissionIds } = params;

    // Find permission set
    const permissionSet = await this.permissionSetModel.findByPk(
      permissionSetId,
      { transaction },
    );

    if (!permissionSet) {
      throw new NotFoundException('Conjunto de permissões não encontrado');
    }

    // Validate all permission IDs exist
    const permissions = await this.permissionModel.findAll({
      where: { id: permissionIds },
      transaction,
    });

    if (permissions.length !== permissionIds.length) {
      throw new NotFoundException(
        'Uma ou mais permissões não foram encontradas',
      );
    }

    // Delete existing associations
    await this.permissionSetPermissionModel.destroy({
      where: { permissionSetId },
      transaction,
    });

    // Create new associations
    const associations = permissionIds.map((permissionId) => ({
      permissionSetId,
      permissionId,
    }));

    await this.permissionSetPermissionModel.bulkCreate(associations, {
      transaction,
    });

    return {
      id: permissionSet.id,
      name: permissionSet.name,
      permissions: permissions.map((p) => ({
        id: p.id,
        name: p.name,
      })),
    };
  }
}
