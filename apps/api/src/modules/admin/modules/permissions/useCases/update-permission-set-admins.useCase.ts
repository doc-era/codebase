import { Injectable, NotFoundException } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { InjectModel } from '@nestjs/sequelize';
import { AdminPermissionSet } from '../../../../../database/models/admin-permission-set.model';
import { Admin } from '../../../../../database/models/admin.model';
import { AdminAdminPermissionSet } from '../../../../../database/models/admin-admin-permission-set.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  permissionSetId: string;
  adminIds: string[];
};

type Response = {
  id: string;
  name: string;
  admins: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  }[];
};

@Injectable()
export class UpdatePermissionSetAdminsUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    private readonly sequelize: Sequelize,
    @InjectModel(AdminPermissionSet)
    private readonly permissionSetModel: typeof AdminPermissionSet,
    @InjectModel(Admin)
    private readonly adminModel: typeof Admin,
    @InjectModel(AdminAdminPermissionSet)
    private readonly adminPermissionSetModel: typeof AdminAdminPermissionSet,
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

    const { permissionSetId, adminIds } = params;

    // Find permission set
    const permissionSet = await this.permissionSetModel.findByPk(
      permissionSetId,
      { transaction },
    );

    if (!permissionSet) {
      throw new NotFoundException('Conjunto de permissões não encontrado');
    }

    // If adminIds is not empty, validate they exist
    let admins: Admin[] = [];
    if (adminIds.length > 0) {
      admins = await this.adminModel.findAll({
        where: { id: adminIds },
        transaction,
      });

      if (admins.length !== adminIds.length) {
        throw new NotFoundException(
          'Um ou mais administradores não foram encontrados',
        );
      }
    }

    // Delete existing associations for this permission set
    await this.adminPermissionSetModel.destroy({
      where: { permissionSetId },
      transaction,
    });

    // Create new associations if any admins provided
    if (adminIds.length > 0) {
      const associations = adminIds.map((adminId) => ({
        adminId,
        permissionSetId,
      }));

      await this.adminPermissionSetModel.bulkCreate(associations, {
        transaction,
      });
    }

    return {
      id: permissionSet.id,
      name: permissionSet.name,
      admins: admins.map((a) => ({
        id: a.id,
        email: a.email,
        firstName: a.firstName,
        lastName: a.lastName,
      })),
    };
  }
}
