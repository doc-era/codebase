import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import OrganizationDepartment from '../../../../../../database/models/organization-department.model';

type Params = {
  folderId: string;
  userId: string;
  organizationId: string;
};

type Response = {
  hasAccess: boolean;
  reason?: string;
};

@Injectable()
export class CheckFolderAccessUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { folderId, userId, organizationId } = params;

    // Get the folder with its departments
    const folder = await this.folderModel.findOne({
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
      return {
        hasAccess: false,
        reason: 'Folder not found',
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
        reason: 'User is not a member of this organization',
      };
    }

    const userDepartmentIds = new Set(
      member.departments.map((dept) => dept.id),
    );

    // Check if folder has direct department access
    if (folder.departments && folder.departments.length > 0) {
      const hasDirectAccess = folder.departments.some((dept) =>
        userDepartmentIds.has(dept.id),
      );

      if (hasDirectAccess) {
        return {
          hasAccess: true,
          reason: 'Direct department access to folder',
        };
      }

      // Folder has departments but user doesn't have access
      return {
        hasAccess: false,
        reason: 'User not in folder departments',
      };
    }

    // Folder has no departments, check parent folder hierarchy
    if (folder.parentFolderId) {
      const parentAccess = await this.checkFolderAccessRecursive(
        folder.parentFolderId,
        userDepartmentIds,
        organizationId,
        transaction,
      );

      if (parentAccess.hasAccess !== null) {
        return parentAccess;
      }
    }

    // No departments found in folder or parent hierarchy - visible to all
    return {
      hasAccess: true,
      reason: 'Folder and parent folders have no departments (visible to all)',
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
          reason: 'Access through parent folder department',
        };
      } else {
        return {
          hasAccess: false,
          reason: 'User not in parent folder departments',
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
