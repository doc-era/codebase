import { Injectable } from '@nestjs/common';
import type { MessageKey } from '@doc-era/i18n';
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
  /** Catalog key (`errors.documents.access.*`) explaining the decision. */
  reasonCode?: MessageKey;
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
        reasonCode: 'errors.documents.access.notFound',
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
        reasonCode: 'errors.documents.access.notMember',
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
          reasonCode: 'errors.documents.access.directDepartment',
        };
      }

      // Document has departments but user doesn't have access
      return {
        hasAccess: false,
        reasonCode: 'errors.documents.access.notInDocumentDepartment',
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
      reasonCode: 'errors.documents.access.visibleToAll',
    };
  }

  private async checkFolderAccessRecursive(
    folderId: string,
    userDepartmentIds: Set<string>,
    organizationId: string,
    transaction?: Transaction,
  ): Promise<{ hasAccess: boolean | null; reasonCode?: MessageKey }> {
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
          reasonCode: 'errors.documents.access.parentFolderDepartment',
        };
      } else {
        return {
          hasAccess: false,
          reasonCode: 'errors.documents.access.notInParentFolderDepartment',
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
