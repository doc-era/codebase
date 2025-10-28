import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import OrganizationRole from '../../../../../../database/models/organization-role.model';

type Params = {
  organizationId: string;
  roleId: string;
  name?: string;
  description?: string;
  isActive?: boolean;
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
export class UpdateRoleUseCase implements IUseCase<Params, Response> {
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

    const { organizationId, roleId, name, description, isActive } = params;

    // Find role
    const role = await this.organizationRoleModel.findOne({
      where: {
        id: roleId,
        organizationId,
      },
      transaction,
    });

    if (!role) {
      throw new NotFoundException('Cargo não encontrado');
    }

    // Cannot edit system roles
    if (role.isSystemRole) {
      throw new ForbiddenException(
        'Cargos do sistema não podem ser editados. Apenas cargos personalizados podem ser modificados.',
      );
    }

    // If name is being changed, check for conflicts
    if (name && name.trim() !== role.name) {
      const existingRole = await this.organizationRoleModel.findOne({
        where: {
          organizationId,
          name: name.trim(),
        },
        transaction,
      });

      if (existingRole) {
        throw new ConflictException(
          'Já existe um cargo com este nome nesta organização',
        );
      }
    }

    // Validate name if provided
    if (name !== undefined && name.trim().length === 0) {
      throw new BadRequestException('Nome do cargo não pode ser vazio');
    }

    // Update role
    await role.update(
      {
        ...(name !== undefined && { name: name.trim() }),
        ...(description !== undefined && {
          description: description?.trim() || null,
        }),
        ...(isActive !== undefined && { isActive }),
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
