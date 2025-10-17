import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { InjectModel } from '@nestjs/sequelize';
import { Admin } from '../../../../../database/models/admin.model';
import { AdminPermissionSet } from '../../../../../database/models/admin-permission-set.model';
import { AdminAdminPermissionSet } from '../../../../../database/models/admin-admin-permission-set.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  id: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  isActive?: boolean;
  permissionSetIds?: string[];
};

type Response = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
  permissionSets: {
    id: string;
    name: string;
    description: string;
  }[];
  updatedAt: Date;
};

@Injectable()
export class UpdateAdminUseCase implements IUseCase<Params, Response> {
  constructor(
    private readonly sequelize: Sequelize,
    @InjectModel(Admin) private readonly adminModel: typeof Admin,
    @InjectModel(AdminPermissionSet)
    private readonly permissionSetModel: typeof AdminPermissionSet,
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

    const { id, email, firstName, lastName, isActive, permissionSetIds } =
      params;

    // Find admin
    const admin = await this.adminModel.findByPk(id, { transaction });

    if (!admin) {
      throw new NotFoundException('Administrador não encontrado');
    }

    // Check email uniqueness if changing
    if (email && email !== admin.email) {
      const existingAdmin = await this.adminModel.findOne({
        where: { email },
        transaction,
      });

      if (existingAdmin) {
        throw new ConflictException('Email já está em uso');
      }
    }

    // Update basic fields
    if (email !== undefined) admin.email = email;
    if (firstName !== undefined) admin.firstName = firstName;
    if (lastName !== undefined) admin.lastName = lastName;
    if (isActive !== undefined) admin.isActive = isActive;

    await admin.save({ transaction });

    // Update permission sets if provided
    if (permissionSetIds !== undefined) {
      // Remove existing associations
      await this.adminPermissionSetModel.destroy({
        where: { adminId: id },
        transaction,
      });

      // Add new associations if any
      if (permissionSetIds.length > 0) {
        // Validate permission sets exist
        const permissionSets = await this.permissionSetModel.findAll({
          where: { id: permissionSetIds },
          transaction,
        });

        if (permissionSets.length !== permissionSetIds.length) {
          throw new ConflictException(
            'Um ou mais conjuntos de permissões não encontrados',
          );
        }

        // Create associations
        const associations = permissionSetIds.map((permissionSetId) => ({
          adminId: id,
          permissionSetId,
        }));

        await this.adminPermissionSetModel.bulkCreate(associations, {
          transaction,
        });
      }
    }

    // Fetch updated admin with permission sets
    const updatedAdmin = await this.adminModel.findByPk(id, {
      include: [
        {
          model: AdminPermissionSet,
          as: 'permissionSets',
          through: { attributes: [] },
          attributes: ['id', 'name', 'description'],
        },
      ],
      transaction,
    });

    return {
      id: updatedAdmin!.id,
      email: updatedAdmin!.email,
      firstName: updatedAdmin!.firstName,
      lastName: updatedAdmin!.lastName,
      isActive: updatedAdmin!.isActive,
      permissionSets: updatedAdmin!.permissionSets
        ? updatedAdmin!.permissionSets.map((ps) => ({
            id: ps.id,
            name: ps.name,
            description: ps.description,
          }))
        : [],
      updatedAt: updatedAdmin!.updatedAt,
    };
  }
}
