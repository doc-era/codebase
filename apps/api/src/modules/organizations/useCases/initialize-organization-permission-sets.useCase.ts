import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../shared/useCases/use_case.interface';
import OrganizationPermission from '../../../database/models/organization-permission.model';
import OrganizationPermissionSet from '../../../database/models/organization-permission-set.model';
import OrganizationPermissionSetPermission from '../../../database/models/organization-permission-set-permission.model';

type Params = {
  organizationId: string;
};

type Response = {
  ownerSetId: string;
  adminSetId: string;
  memberSetId: string;
};

@Injectable()
export class InitializeOrganizationPermissionSetsUseCase
  implements IUseCase<Params, Response>
{
  constructor(
    @InjectModel(OrganizationPermission)
    private readonly organizationPermissionModel: typeof OrganizationPermission,
    @InjectModel(OrganizationPermissionSet)
    private readonly organizationPermissionSetModel: typeof OrganizationPermissionSet,
    @InjectModel(OrganizationPermissionSetPermission)
    private readonly organizationPermissionSetPermissionModel: typeof OrganizationPermissionSetPermission,
  ) {}

  public async execute(
    params: Params,
    transaction: Transaction,
  ): Promise<Response> {
    const { organizationId } = params;

    // Buscar todas as permissões globais
    const allPermissions = await this.organizationPermissionModel.findAll({
      transaction,
    });

    const permissionMap = Object.fromEntries(
      allPermissions.map((p) => [p.name, p.id]),
    );

    // Criar Owner permission set (todas as permissões)
    const ownerSet = await this.organizationPermissionSetModel.create(
      {
        organizationId,
        name: 'Owner',
        description: 'Acesso completo à organização com todas as permissões',
        isActive: true,
      },
      { transaction },
    );

    // Criar Admin permission set (todas exceto billing.manage)
    const adminSet = await this.organizationPermissionSetModel.create(
      {
        organizationId,
        name: 'Admin',
        description:
          'Acesso administrativo exceto gerenciamento de faturamento',
        isActive: true,
      },
      { transaction },
    );

    // Criar Member permission set (apenas views)
    const memberSet = await this.organizationPermissionSetModel.create(
      {
        organizationId,
        name: 'Member',
        description: 'Acesso básico de membro com permissões de visualização',
        isActive: true,
      },
      { transaction },
    );

    // Associar permissões ao Owner (todas)
    const ownerPermissions = allPermissions.map((permission) => ({
      permissionSetId: ownerSet.id,
      permissionId: permission.id,
    }));

    // Associar permissões ao Admin (todas exceto billing.manage)
    const adminPermissions = allPermissions
      .filter((p) => p.name !== 'billing.manage')
      .map((permission) => ({
        permissionSetId: adminSet.id,
        permissionId: permission.id,
      }));

    // Associar permissões ao Member (apenas views)
    const memberPermissionNames = ['members.view', 'settings.view'];
    const memberPermissions = memberPermissionNames
      .filter((name) => permissionMap[name])
      .map((name) => ({
        permissionSetId: memberSet.id,
        permissionId: permissionMap[name],
      }));

    // Note: departments.manage is automatically included in Owner (all permissions)
    // and Admin (all except billing.manage) sets through the filtering above

    // Inserir todas as associações
    await this.organizationPermissionSetPermissionModel.bulkCreate(
      [...ownerPermissions, ...adminPermissions, ...memberPermissions],
      { transaction },
    );

    return {
      ownerSetId: ownerSet.id,
      adminSetId: adminSet.id,
      memberSetId: memberSet.id,
    };
  }
}
