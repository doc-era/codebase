import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction, Op } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../../database/models/document.model';
import DocumentDate from '../../../../../../database/models/document-date.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import OrganizationDepartment from '../../../../../../database/models/organization-department.model';
import StorageFile from '../../../../../../database/models/storage-file.model';
import { loadDocumentVisibility } from '../../../../../../shared/utils/document-visibility.loader';

type Params = {
  organizationId: string;
  userId: string;
};

type Response = {
  documentsPerMonth: { month: string; count: number }[];
  datesResolvedVsPending: { resolved: number; pending: number };
  documentsByType: { type: string; count: number }[];
};

@Injectable()
export class GetDashboardChartsUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentDate)
    private readonly documentDateModel: typeof DocumentDate,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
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
    // page); the department filter below only looks at the document itself.
    const visibility = await loadDocumentVisibility(
      this.sequelize,
      organizationId,
      userId,
      transaction,
    );

    // Get all accessible documents with versions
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
                attributes: ['mimeType', 'originalFilename'],
              },
            ],
            limit: 1,
            order: [['versionNumber', 'DESC']],
            separate: true,
          },
          {
            model: DocumentDate,
            as: 'dates',
            attributes: ['id', 'resolved'],
          },
        ],
        transaction,
      })
    ).filter((doc) => visibility.canSeeFolder(doc.folderId));

    // Calculate documents per month (last 6 months)
    const monthCounts = new Map<string, number>();
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    // Initialize all months with 0
    for (let i = 0; i < 6; i++) {
      const date = new Date();
      date.setMonth(date.getMonth() - i);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      monthCounts.set(monthKey, 0);
    }

    // Count documents by month
    documents.forEach((doc) => {
      if (doc.createdAt >= sixMonthsAgo) {
        const monthKey = `${doc.createdAt.getFullYear()}-${String(doc.createdAt.getMonth() + 1).padStart(2, '0')}`;
        if (monthCounts.has(monthKey)) {
          monthCounts.set(monthKey, (monthCounts.get(monthKey) || 0) + 1);
        }
      }
    });

    const documentsPerMonth = Array.from(monthCounts.entries())
      .map(([month, count]) => ({ month, count }))
      .reverse(); // Oldest first

    // Count resolved vs pending dates
    let resolvedCount = 0;
    let pendingCount = 0;

    documents.forEach((doc) => {
      doc.dates?.forEach((date) => {
        if (date.resolved) {
          resolvedCount++;
        } else {
          pendingCount++;
        }
      });
    });

    const datesResolvedVsPending = {
      resolved: resolvedCount,
      pending: pendingCount,
    };

    // Count documents by type (file extension)
    const typeCounts = new Map<string, number>();

    documents.forEach((doc) => {
      if (doc.versions && doc.versions.length > 0) {
        const version = doc.versions[0];
        if (version.storageFile && version.storageFile.originalFilename) {
          const filename = version.storageFile.originalFilename;
          const extension =
            filename.split('.').pop()?.toUpperCase() || 'UNKNOWN';
          typeCounts.set(extension, (typeCounts.get(extension) || 0) + 1);
        }
      }
    });

    const documentsByType = Array.from(typeCounts.entries())
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count) // Most common first
      .slice(0, 10); // Top 10 types

    return {
      documentsPerMonth,
      datesResolvedVsPending,
      documentsByType,
    };
  }
}
