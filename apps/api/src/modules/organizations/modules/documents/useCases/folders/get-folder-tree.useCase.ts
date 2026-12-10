import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import Document from '../../../../../../database/models/document.model';
import DocumentDate from '../../../../../../database/models/document-date.model';
import OrganizationDepartment from '../../../../../../database/models/organization-department.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import User from '../../../../../../database/models/user.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import StorageFile from '../../../../../../database/models/storage-file.model';
import {
  ContentCreatorDto,
  customerAccountCreatorInclude,
  toContentCreator,
} from '../../../../../../shared/utils/content-creator';

interface GetFolderTreeParams {
  organizationId: string;
  userId: string;
}

interface TreeNode {
  id: string;
  name: string;
  type: 'folder' | 'document';
  departments: Array<{ id: string; name: string }>;
  children?: TreeNode[];
  latestVersion?: {
    id: string;
    versionNumber: number;
    storageFile: {
      id: string;
      originalName: string;
      mimeType: string;
      size: number;
    };
    createdAt: Date;
  };
  dates?: Array<{
    id: string;
    label: string;
    date: string;
    resolved: boolean;
    resolvedAt?: string;
    resolvedBy?: {
      id: string;
      firstName: string;
      lastName: string;
    };
    resolutionNotes?: string;
    createdBy: {
      id: string;
      firstName: string;
      lastName: string;
    };
    createdAt: string;
  }>;
  createdBy: ContentCreatorDto | null;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class GetFolderTreeUseCase {
  constructor(
    @InjectModel(DocumentFolder)
    private documentFolderModel: typeof DocumentFolder,
    @InjectModel(Document)
    private documentModel: typeof Document,
    @InjectModel(OrganizationMember)
    private memberModel: typeof OrganizationMember,
  ) {}

  async execute(params: GetFolderTreeParams): Promise<TreeNode[]> {
    const { organizationId, userId } = params;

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

    // Get all folders and documents
    const [allFolders, allDocuments] = await Promise.all([
      this.documentFolderModel.findAll({
        where: { organizationId },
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
        where: { organizationId },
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
          {
            model: DocumentDate,
            as: 'dates',
            attributes: [
              'id',
              'label',
              'date',
              'resolved',
              'resolvedAt',
              'resolutionNotes',
              'createdAt',
            ],
            include: [
              {
                model: User,
                as: 'createdBy',
                attributes: ['id', 'firstName', 'lastName'],
              },
              {
                model: User,
                as: 'resolvedBy',
                attributes: ['id', 'firstName', 'lastName'],
                required: false,
              },
            ],
            separate: true,
            // Order by resolved (pendentes first), then by date ascending
            order: [
              ['resolved', 'ASC'],
              ['date', 'ASC'],
            ],
          },
        ],
        order: [['name', 'ASC']],
      }),
    ]);

    // Filter by access control
    const accessibleFolders = allFolders.filter((folder) => {
      if (folder.departments.length === 0) return true;
      return folder.departments.some((dept) =>
        userDepartmentIds.includes(dept.id),
      );
    });

    const accessibleDocuments = allDocuments.filter((document) => {
      if (document.departments.length === 0) return true;
      return document.departments.some((dept) =>
        userDepartmentIds.includes(dept.id),
      );
    });

    // Build tree structure
    const buildTree = (parentId: string | null): TreeNode[] => {
      // Get folders at this level
      const folders = accessibleFolders
        .filter((f) => f.parentFolderId === parentId)
        .map((folder) => ({
          id: folder.id,
          name: folder.name,
          type: 'folder' as const,
          description: folder.description,
          departments: folder.departments.map((d) => ({
            id: d.id,
            name: d.name,
          })),
          children: buildTree(folder.id),
          createdBy: toContentCreator(
            folder.createdBy,
            folder.createdByCustomerAccount,
            { withEmail: true },
          ),
          createdAt: folder.createdAt,
          updatedAt: folder.updatedAt,
        }));

      // Get documents at this level
      const documents = accessibleDocuments
        .filter((d) => d.folderId === parentId)
        .map((document) => ({
          id: document.id,
          name: document.name,
          type: 'document' as const,
          departments: document.departments.map((d) => ({
            id: d.id,
            name: d.name,
          })),
          description: document.description,
          latestVersion: document.versions?.[0]
            ? {
                id: document.versions[0].id,
                versionNumber: document.versions[0].versionNumber,
                storageFile: {
                  id: document.versions[0].storageFile.id,
                  originalName:
                    document.versions[0].storageFile.originalFilename,
                  mimeType: document.versions[0].storageFile.mimeType,
                  size: document.versions[0].storageFile.size,
                },
                createdAt: document.versions[0].createdAt,
              }
            : undefined,
          dates: document.dates?.map((date) => ({
            id: date.id,
            label: date.label,
            date: date.date as unknown as string,
            resolved: date.resolved,
            resolvedAt: date.resolvedAt?.toISOString(),
            resolvedBy: date.resolvedBy
              ? {
                  id: date.resolvedBy.id,
                  firstName: date.resolvedBy.firstName,
                  lastName: date.resolvedBy.lastName,
                }
              : undefined,
            resolutionNotes: date.resolutionNotes || undefined,
            createdBy: {
              id: date.createdBy.id,
              firstName: date.createdBy.firstName,
              lastName: date.createdBy.lastName,
            },
            createdAt: date.createdAt.toISOString(),
          })),
          createdBy: toContentCreator(
            document.createdBy,
            document.createdByCustomerAccount,
            { withEmail: true },
          ),
          createdAt: document.createdAt,
          updatedAt: document.updatedAt,
        }));

      // Sort: folders first, then documents, both alphabetically
      return [...folders, ...documents].sort((a, b) => {
        if (a.type !== b.type) {
          return a.type === 'folder' ? -1 : 1;
        }
        return a.name.localeCompare(b.name);
      });
    };

    return buildTree(null);
  }
}
