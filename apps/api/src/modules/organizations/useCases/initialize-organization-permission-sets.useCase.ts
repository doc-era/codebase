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
  viewerSetId: string;
  editorSetId: string;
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
        name: 'Proprietário',
        systemKey: 'owner',
        description: 'Acesso completo à organização com todas as permissões',
        isActive: true,
      },
      { transaction },
    );

    // Criar Admin permission set (todas exceto billing.manage)
    const adminSet = await this.organizationPermissionSetModel.create(
      {
        organizationId,
        name: 'Administrador',
        systemKey: 'admin',
        description:
          'Acesso administrativo exceto gerenciamento de faturamento',
        isActive: true,
      },
      { transaction },
    );

    const viewerSet = await this.organizationPermissionSetModel.create(
      {
        organizationId,
        name: 'Visualizador',
        systemKey: 'viewer',
        description: 'Acesso de visualização com permissões de visualização',
        isActive: true,
      },
      { transaction },
    );

    const editorSet = await this.organizationPermissionSetModel.create(
      {
        organizationId,
        name: 'Editor',
        systemKey: 'editor',
        description: 'Acesso de edição com permissões de edição',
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

    const viewerPermissionNames = [
      'documents.view',
      'folders.view',
      'dates.view',
      'comments.view',
      'document-types.read',
      'workflows.read',
      'roles.read',
    ];
    const viewerPermissions = viewerPermissionNames
      .filter((name) => permissionMap[name])
      .map((name) => ({
        permissionSetId: viewerSet.id,
        permissionId: permissionMap[name],
      }));

    const editorPermissionNames = [
      'documents.view',
      'folders.view',
      'dates.view',
      'documents.create',
      'documents.edit',
      'documents.delete',
      'documents.download',
      'folders.create',
      'folders.edit',
      'folders.delete',
      'dates.create',
      'dates.edit',
      'dates.delete',
      'comments.create',
      'comments.edit',
      'comments.delete',
      'document-types.read',
      'workflows.read',
      'workflows.create',
      'roles.read',
    ];
    const editorPermissions = editorPermissionNames
      .filter((name) => permissionMap[name])
      .map((name) => ({
        permissionSetId: editorSet.id,
        permissionId: permissionMap[name],
      }));

    // Note: departments.manage is automatically included in Owner (all permissions)
    // and Admin (all except billing.manage) sets through the filtering above

    // Inserir todas as associações
    await this.organizationPermissionSetPermissionModel.bulkCreate(
      [
        ...ownerPermissions,
        ...adminPermissions,
        ...viewerPermissions,
        ...editorPermissions,
      ],
      { transaction },
    );

    return {
      ownerSetId: ownerSet.id,
      adminSetId: adminSet.id,
      viewerSetId: viewerSet.id,
      editorSetId: editorSet.id,
    };
  }
}
