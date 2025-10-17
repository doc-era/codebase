import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';
import { Transaction } from 'sequelize';
import { InjectModel } from '@nestjs/sequelize';
import { AdminPermissionSet } from '../../../../../database/models/admin-permission-set.model';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';

type Params = {
  id: string;
  name?: string;
  description?: string;
  isActive?: boolean;
};

type Response = {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  updatedAt: Date;
};

@Injectable()
export class UpdatePermissionSetUseCase implements IUseCase<Params, Response> {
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

    const { id, name, description, isActive } = params;

    // Find permission set
    const permissionSet = await this.permissionSetModel.findByPk(id, {
      transaction,
    });

    if (!permissionSet) {
      throw new NotFoundException('Conjunto de permissões não encontrado');
    }

    // If name is being updated, check for uniqueness
    if (name && name !== permissionSet.name) {
      const existing = await this.permissionSetModel.findOne({
        where: { name },
        transaction,
      });

      if (existing) {
        throw new ConflictException(
          'Já existe um conjunto de permissões com este nome',
        );
      }
    }

    // Update fields
    if (name !== undefined) permissionSet.name = name;
    if (description !== undefined) permissionSet.description = description;
    if (isActive !== undefined) permissionSet.isActive = isActive;

    await permissionSet.save({ transaction });

    return {
      id: permissionSet.id,
      name: permissionSet.name,
      description: permissionSet.description,
      isActive: permissionSet.isActive,
      updatedAt: permissionSet.updatedAt,
    };
  }
}
