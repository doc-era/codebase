import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import Document from '../../../../../../database/models/document.model';
import OrganizationDepartment from '../../../../../../database/models/organization-department.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import User from '../../../../../../database/models/user.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import StorageFile from '../../../../../../database/models/storage-file.model';
import {
  customerAccountCreatorInclude,
  toContentCreator,
} from '../../../../../../shared/utils/content-creator';

interface ListFoldersParams {
  organizationId: string;
  parentFolderId?: string;
  userId: string;
}

@Injectable()
export class ListFoldersUseCase {
  constructor(
    @InjectModel(DocumentFolder)
    private documentFolderModel: typeof DocumentFolder,
    @InjectModel(Document)
    private documentModel: typeof Document,
    @InjectModel(OrganizationMember)
    private memberModel: typeof OrganizationMember,
  ) {}

  async execute(params: ListFoldersParams) {
    const { organizationId, parentFolderId, userId } = params;

    // Get user's departments
    const member = await this.memberModel.findOne({
      where: { organizationId, userId },
      include: [
        {
          model: OrganizationDepartment,
          as: 'departments',
          through: { attributes: [] },
        },
      ],
    });

    const userDepartmentIds = member?.departments?.map((d) => d.id) || [];

    // Get all folders and documents in this level
    const [folders, documents] = await Promise.all([
      this.documentFolderModel.findAll({
        where: {
          organizationId,
          parentFolderId: parentFolderId || null,
        },
        include: [
          {
            model: OrganizationDepartment,
            as: 'departments',
            through: { attributes: [] },
            attributes: ['id', 'name'],
          },
          {
            model: User,
            as: 'createdBy',
            attributes: ['id', 'firstName', 'lastName', 'email'],
          },
          customerAccountCreatorInclude('createdByCustomerAccount'),
        ],
        order: [['name', 'ASC']],
      }),
      this.documentModel.findAll({
        where: {
          organizationId,
          folderId: parentFolderId || null,
        },
        include: [
          {
            model: OrganizationDepartment,
            as: 'departments',
            through: { attributes: [] },
            attributes: ['id', 'name'],
          },
          {
            model: User,
            as: 'createdBy',
            attributes: ['id', 'firstName', 'lastName', 'email'],
          },
          customerAccountCreatorInclude('createdByCustomerAccount'),
          {
            model: DocumentVersion,
            as: 'versions',
            attributes: ['id', 'versionNumber', 'storageFileId', 'createdAt'],
            include: [
              {
                model: StorageFile,
                as: 'storageFile',
                attributes: ['id', 'originalFilename', 'mimeType', 'size'],
              },
            ],
            limit: 1,
            order: [['versionNumber', 'DESC']],
            separate: true,
          },
        ],
        order: [['name', 'ASC']],
      }),
    ]);

    // Filter folders based on department access
    const accessibleFolders = folders.filter((folder) => {
      // If no departments, everyone can see
      if (folder.departments.length === 0) return true;
      // Check if user has at least one matching department
      return folder.departments.some((dept) =>
        userDepartmentIds.includes(dept.id),
      );
    });

    // Filter documents based on department access
    const accessibleDocuments = documents.filter((document) => {
      // If no departments, everyone can see
      if (document.departments.length === 0) return true;
      // Check if user has at least one matching department
      return document.departments.some((dept) =>
        userDepartmentIds.includes(dept.id),
      );
    });

    // Format response
    const filteredFolders = accessibleFolders.map((folder) => ({
      id: folder.id,
      name: folder.name,
      description: folder.description,
      parentFolderId: folder.parentFolderId,
      departments: folder.departments.map((d) => ({
        id: d.id,
        name: d.name,
      })),
      createdBy: toContentCreator(
        folder.createdBy,
        folder.createdByCustomerAccount,
        { withEmail: true },
      ),
      createdAt: folder.createdAt,
      updatedAt: folder.updatedAt,
    }));

    const filteredDocuments = accessibleDocuments.map((document) => ({
      id: document.id,
      name: document.name,
      description: document.description,
      folderId: document.folderId,
      departments: document.departments.map((d) => ({
        id: d.id,
        name: d.name,
      })),
      latestVersion: document.versions?.[0]
        ? {
            id: document.versions[0].id,
            versionNumber: document.versions[0].versionNumber,
            storageFile: {
              id: document.versions[0].storageFile.id,
              originalName: document.versions[0].storageFile.originalFilename,
              mimeType: document.versions[0].storageFile.mimeType,
              size: document.versions[0].storageFile.size,
            },
            createdAt: document.versions[0].createdAt,
          }
        : null,
      createdBy: toContentCreator(
        document.createdBy,
        document.createdByCustomerAccount,
        { withEmail: true },
      ),
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
    }));

    return {
      folders: filteredFolders,
      documents: filteredDocuments,
    };
  }
}
