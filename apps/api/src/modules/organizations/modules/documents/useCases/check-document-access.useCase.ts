import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../database/models/document.model';
import DocumentFolder from '../../../../../database/models/document-folder.model';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import OrganizationDepartment from '../../../../../database/models/organization-department.model';
import { Sequelize } from 'sequelize-typescript';

type Params = {
  documentId: string;
  userId: string;
  organizationId: string;
};

type Response = {
  hasAccess: boolean;
  reason?: string;
};

@Injectable()
export class CheckDocumentAccessUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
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

    const { documentId, userId, organizationId } = params;

    // Get the document with its departments
    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId },
      include: [
        {
          model: OrganizationDepartment,
          as: 'departments',
          through: { attributes: [] },
        },
      ],
      transaction,
    });

    if (!document) {
      return {
        hasAccess: false,
        reason: 'Documento não encontrado',
      };
    }

    // Get user's departments in this organization
    const member = await this.memberModel.findOne({
      where: { userId, organizationId },
      include: [
        {
          model: OrganizationDepartment,
          as: 'departments',
          through: { attributes: [] },
        },
      ],
      transaction,
    });

    if (!member) {
      return {
        hasAccess: false,
        reason: 'Usuário não é membro desta organização',
      };
    }

    const userDepartmentIds = new Set(
      member.departments.map((dept) => dept.id),
    );

    // Check if document has direct department access
    if (document.departments && document.departments.length > 0) {
      const hasDirectAccess = document.departments.some((dept) =>
        userDepartmentIds.has(dept.id),
      );

      if (hasDirectAccess) {
        return {
          hasAccess: true,
          reason: 'Acesso direto ao departamento do documento',
        };
      }

      // Document has departments but user doesn't have access
      return {
        hasAccess: false,
        reason: 'Usuário não está no departamento do documento',
      };
    }

    // Document has no departments, check folder hierarchy
    if (document.folderId) {
      const folderAccess = await this.checkFolderAccessRecursive(
        document.folderId,
        userDepartmentIds,
        organizationId,
        transaction,
      );

      if (folderAccess.hasAccess !== null) {
        return folderAccess;
      }
    }

    // No departments found in document or folder hierarchy - visible to all
    return {
      hasAccess: true,
      reason: 'Documento e pastas não têm departamentos (visível para todos)',
    };
  }

  private async checkFolderAccessRecursive(
    folderId: string,
    userDepartmentIds: Set<string>,
    organizationId: string,
    transaction?: Transaction,
  ): Promise<{ hasAccess: boolean | null; reason?: string }> {
    // Unscoped: a deleted ancestor folder still restricts what sits inside it.
    const folder = await this.folderModel.unscoped().findOne({
      where: { id: folderId, organizationId },
      include: [
        {
          model: OrganizationDepartment,
          as: 'departments',
          through: { attributes: [] },
        },
      ],
      transaction,
    });

    if (!folder) {
      return { hasAccess: null };
    }

    // Check if folder has departments
    if (folder.departments && folder.departments.length > 0) {
      const hasAccess = folder.departments.some((dept) =>
        userDepartmentIds.has(dept.id),
      );

      if (hasAccess) {
        return {
          hasAccess: true,
          reason: 'Acesso através do departamento da pasta pai',
        };
      } else {
        return {
          hasAccess: false,
          reason: 'Usuário não está no departamento da pasta pai',
        };
      }
    }

    // Folder has no departments, check parent folder
    if (folder.parentFolderId) {
      return this.checkFolderAccessRecursive(
        folder.parentFolderId,
        userDepartmentIds,
        organizationId,
        transaction,
      );
    }

    // Reached root folder with no departments
    return { hasAccess: null };
  }
}
