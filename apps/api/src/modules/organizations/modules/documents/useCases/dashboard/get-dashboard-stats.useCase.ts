import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction, Op } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../../database/models/document.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import DocumentDate from '../../../../../../database/models/document-date.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import OrganizationDepartment from '../../../../../../database/models/organization-department.model';
import StorageFile from '../../../../../../database/models/storage-file.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import { loadDocumentVisibility } from '../../../../../../shared/utils/document-visibility.loader';

type Params = {
  organizationId: string;
  userId: string;
};

type Response = {
  totalDocuments: number;
  totalFolders: number;
  documentsByDepartment: { departmentName: string; count: number }[];
  recentDocuments: number;
  storageUsed: number;
  documentsWithoutDates: number;
};

@Injectable()
export class GetDashboardStatsUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(DocumentDate)
    private readonly documentDateModel: typeof DocumentDate,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    private readonly sequelize: Sequelize,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { organizationId, userId } = params;

    // Get user's departments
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

    const userDepartmentIds = member?.departments?.map((dept) => dept.id) || [];

    // Folders restrict everything below them (same rule as the documents
    // page); the department filters below only look at the item itself.
    const visibility = await loadDocumentVisibility(
      this.sequelize,
      organizationId,
      userId,
      transaction,
    );

    // Get all accessible documents
    const documents = (
      await this.documentModel.findAll({
        where: {
          organizationId,
          [Op.or]: [
            { '$departments.id$': null },
            { '$departments.id$': { [Op.in]: userDepartmentIds } },
          ],
        },
        include: [
          {
            model: OrganizationDepartment,
            as: 'departments',
            through: { attributes: [] },
            required: false,
          },
          {
            model: DocumentVersion,
            as: 'versions',
            attributes: ['id', 'storageFileId'],
            include: [
              {
                model: StorageFile,
                as: 'storageFile',
                attributes: ['size'],
              },
            ],
          },
          {
            model: DocumentDate,
            as: 'dates',
            attributes: ['id'],
          },
        ],
        transaction,
      })
    ).filter((doc) => visibility.canSeeFolder(doc.folderId));

    // Get all accessible folders
    const folders = (
      await this.folderModel.findAll({
        where: {
          organizationId,
          [Op.or]: [
            { '$departments.id$': null },
            { '$departments.id$': { [Op.in]: userDepartmentIds } },
          ],
        },
        include: [
          {
            model: OrganizationDepartment,
            as: 'departments',
            through: { attributes: [] },
            required: false,
          },
        ],
        transaction,
      })
    ).filter((folder) => visibility.canSeeFolder(folder.id));

    // Calculate stats
    const totalDocuments = documents.length;
    const totalFolders = folders.length;

    // Count recent documents (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const recentDocuments = documents.filter(
      (doc) => doc.createdAt >= sevenDaysAgo,
    ).length;

    // Calculate storage used
    let storageUsed = 0;
    documents.forEach((doc) => {
      doc.versions?.forEach((version) => {
        if (version.storageFile) {
          storageUsed += version.storageFile.size;
        }
      });
    });

    // Count documents without dates
    const documentsWithoutDates = documents.filter(
      (doc) => !doc.dates || doc.dates.length === 0,
    ).length;

    // Group documents by department
    const departmentCounts = new Map<string, number>();

    // Add counts for documents with departments
    documents.forEach((doc) => {
      if (doc.departments && doc.departments.length > 0) {
        doc.departments.forEach((dept) => {
          const current = departmentCounts.get(dept.name) || 0;
          departmentCounts.set(dept.name, current + 1);
        });
      } else {
        // Documents without departments
        const current = departmentCounts.get('Sem Departamento') || 0;
        departmentCounts.set('Sem Departamento', current + 1);
      }
    });

    const documentsByDepartment = Array.from(departmentCounts.entries()).map(
      ([departmentName, count]) => ({
        departmentName,
        count,
      }),
    );

    return {
      totalDocuments,
      totalFolders,
      documentsByDepartment,
      recentDocuments,
      storageUsed,
      documentsWithoutDates,
    };
  }
}
