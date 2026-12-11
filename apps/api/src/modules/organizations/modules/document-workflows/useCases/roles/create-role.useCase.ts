import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import OrganizationRole from '../../../../../../database/models/organization-role.model';

type Params = {
  organizationId: string;
  name: string;
  description?: string;
};

type Response = {
  id: string;
  name: string;
  description: string | null;
  isSystemRole: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

@Injectable()
export class CreateRoleUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(OrganizationRole)
    private readonly organizationRoleModel: typeof OrganizationRole,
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

    const { organizationId, name, description } = params;

    // Validate name
    if (!name || name.trim().length === 0) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.workflows.roleNameRequired',
      );
    }

    // Check if role with same name already exists in organization
    const existingRole = await this.organizationRoleModel.findOne({
      where: {
        organizationId,
        name: name.trim(),
      },
      transaction,
    });

    if (existingRole) {
      throw new AppException(
        HttpStatus.CONFLICT,
        'errors.workflows.roleNameExists',
      );
    }

    // Create custom role (isSystemRole = false)
    const role = await this.organizationRoleModel.create(
      {
        organizationId,
        name: name.trim(),
        description: description?.trim() || null,
        isSystemRole: false,
        isActive: true,
      },
      { transaction },
    );

    return {
      id: role.id,
      name: role.name,
      description: role.description,
      isSystemRole: role.isSystemRole,
      isActive: role.isActive,
      createdAt: role.createdAt.toISOString(),
      updatedAt: role.updatedAt.toISOString(),
    };
  }
}
