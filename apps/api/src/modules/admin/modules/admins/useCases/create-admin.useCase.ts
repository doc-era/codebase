import { Injectable, ConflictException } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { InjectModel } from '@nestjs/sequelize';
import * as bcrypt from 'bcrypt';
import { Admin } from '../../../../../database/models/admin.model';
import { AdminPermissionSet } from '../../../../../database/models/admin-permission-set.model';
import { AdminAdminPermissionSet } from '../../../../../database/models/admin-admin-permission-set.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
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
  createdAt: Date;
};

@Injectable()
export class CreateAdminUseCase implements IUseCase<Params, Response> {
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

    const { email, password, firstName, lastName, isActive, permissionSetIds } =
      params;

    // Check if email already exists
    const existingAdmin = await this.adminModel.findOne({
      where: { email },
      transaction,
    });

    if (existingAdmin) {
      throw new ConflictException('Email já está em uso');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create admin
    const admin = await this.adminModel.create(
      {
        email,
        password: hashedPassword,
        firstName,
        lastName,
        isActive: isActive ?? true,
      },
      { transaction },
    );

    // Assign permission sets if provided
    if (permissionSetIds && permissionSetIds.length > 0) {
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
        adminId: admin.id,
        permissionSetId,
      }));

      await this.adminPermissionSetModel.bulkCreate(associations, {
        transaction,
      });
    }

    // Fetch admin with permission sets
    const createdAdmin = await this.adminModel.findByPk(admin.id, {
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
      id: createdAdmin!.id,
      email: createdAdmin!.email,
      firstName: createdAdmin!.firstName,
      lastName: createdAdmin!.lastName,
      isActive: createdAdmin!.isActive,
      permissionSets: createdAdmin!.permissionSets
        ? createdAdmin!.permissionSets.map((ps) => ({
            id: ps.id,
            name: ps.name,
            description: ps.description,
          }))
        : [],
      createdAt: createdAdmin!.createdAt,
    };
  }
}
