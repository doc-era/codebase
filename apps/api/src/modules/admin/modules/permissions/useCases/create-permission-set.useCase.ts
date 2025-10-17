import { Injectable, ConflictException } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { InjectModel } from '@nestjs/sequelize';
import { AdminPermissionSet } from '../../../../../database/models/admin-permission-set.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  name: string;
  description: string;
  isActive?: boolean;
};

type Response = {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class CreatePermissionSetUseCase implements IUseCase<Params, Response> {
  constructor(
    private readonly sequelize: Sequelize,
    @InjectModel(AdminPermissionSet)
    private readonly permissionSetModel: typeof AdminPermissionSet,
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

    const { name, description, isActive = true } = params;

    // Check if name already exists
    const existing = await this.permissionSetModel.findOne({
      where: { name },
      transaction,
    });

    if (existing) {
      throw new ConflictException(
        'Já existe um conjunto de permissões com este nome',
      );
    }

    // Create permission set
    const permissionSet = await this.permissionSetModel.create(
      {
        name,
        description,
        isActive,
      },
      { transaction },
    );

    return {
      id: permissionSet.id,
      name: permissionSet.name,
      description: permissionSet.description,
      isActive: permissionSet.isActive,
      createdAt: permissionSet.createdAt,
      updatedAt: permissionSet.updatedAt,
    };
  }
}
