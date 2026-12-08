import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction, Op, literal } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import { departmentAccessSql } from '../../../../../../shared/utils/document-visibility';
import Document from '../../../../../../database/models/document.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import DocumentDate from '../../../../../../database/models/document-date.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import OrganizationDepartment from '../../../../../../database/models/organization-department.model';
import User from '../../../../../../database/models/user.model';

type Params = {
  organizationId: string;
  userId: string;
  limit: number;
  days: number;
};

type Activity = {
  id: string;
  type: 'document_created' | 'version_uploaded' | 'date_resolved';
  documentId: string;
  documentName: string;
  timestamp: Date;
  user: {
    id: string;
    firstName: string;
    lastName: string;
  };
  metadata?: any;
};

type Response = {
  activities: Array<{
    id: string;
    type: 'document_created' | 'version_uploaded' | 'date_resolved';
    documentId: string;
    documentName: string;
    timestamp: string;
    user: {
      id: string;
      firstName: string;
      lastName: string;
    };
    metadata?: any;
  }>;
};

@Injectable()
export class GetRecentActivitiesUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    @InjectModel(DocumentDate)
    private readonly documentDateModel: typeof DocumentDate,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
  ) {}

  /**
   * Each source returns only its newest `limit` rows the user may see
   * (department filter in SQL), which is all the merged top `limit` needs.
   */
  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { organizationId, userId, limit, days } = params;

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

    // Documents with no departments, or one of the user's
    const escape = (value: string) =>
      this.documentModel.sequelize!.escape(value);
    const accessibleDocument = (alias: string) =>
      literal(
        departmentAccessSql(`"${alias}"."id"`, userDepartmentIds, escape),
      );

    // Calculate cutoff date
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    const [recentDocuments, recentVersions, recentResolvedDates] =
      await Promise.all([
        // Get recent documents created
        this.documentModel.findAll({
          where: {
            organizationId,
            createdAt: { [Op.gte]: cutoffDate },
            [Op.and]: [accessibleDocument('Document')],
          },
          include: [
            {
              model: User,
              as: 'createdBy',
              attributes: ['id', 'firstName', 'lastName'],
            },
          ],
          order: [
            ['createdAt', 'DESC'],
            ['id', 'DESC'],
          ],
          limit,
          transaction,
        }),

        // Get recent versions uploaded
        this.versionModel.findAll({
          where: {
            createdAt: { [Op.gte]: cutoffDate },
            [Op.and]: [accessibleDocument('document')],
          },
          include: [
            {
              model: Document,
              as: 'document',
              where: { organizationId },
              required: true,
            },
            {
              model: User,
              as: 'uploadedBy',
              attributes: ['id', 'firstName', 'lastName'],
            },
          ],
          order: [
            ['createdAt', 'DESC'],
            ['id', 'DESC'],
          ],
          limit,
          transaction,
        }),

        // Get recent dates resolved (by a user that still exists)
        this.documentDateModel.findAll({
          where: {
            resolved: true,
            resolvedAt: { [Op.gte]: cutoffDate },
            [Op.and]: [accessibleDocument('document')],
          },
          include: [
            {
              model: Document,
              as: 'document',
              where: { organizationId },
              required: true,
            },
            {
              model: User,
              as: 'resolvedBy',
              attributes: ['id', 'firstName', 'lastName'],
              required: true,
            },
          ],
          order: [
            ['resolvedAt', 'DESC'],
            ['id', 'DESC'],
          ],
          limit,
          transaction,
        }),
      ]);

    // Combine all activities
    const activities: Activity[] = [];

    // Add document creation activities
    recentDocuments.forEach((doc) => {
      activities.push({
        id: `doc-${doc.id}`,
        type: 'document_created',
        documentId: doc.id,
        documentName: doc.name,
        timestamp: doc.createdAt,
        user: {
          id: doc.createdBy.id,
          firstName: doc.createdBy.firstName,
          lastName: doc.createdBy.lastName,
        },
      });
    });

    // Add version upload activities
    recentVersions.forEach((version) => {
      activities.push({
        id: `version-${version.id}`,
        type: 'version_uploaded',
        documentId: version.document.id,
        documentName: version.document.name,
        timestamp: version.createdAt,
        user: {
          id: version.uploadedBy.id,
          firstName: version.uploadedBy.firstName,
          lastName: version.uploadedBy.lastName,
        },
        metadata: {
          versionNumber: version.versionNumber,
        },
      });
    });

    // Add date resolution activities
    recentResolvedDates.forEach((date) => {
      if (date.resolvedBy && date.resolvedAt) {
        activities.push({
          id: `date-${date.id}`,
          type: 'date_resolved',
          documentId: date.document.id,
          documentName: date.document.name,
          timestamp: date.resolvedAt,
          user: {
            id: date.resolvedBy.id,
            firstName: date.resolvedBy.firstName,
            lastName: date.resolvedBy.lastName,
          },
          metadata: {
            dateLabel: date.label,
          },
        });
      }
    });

    // Sort by timestamp descending and limit
    activities.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    const limitedActivities = activities.slice(0, limit);

    return {
      activities: limitedActivities.map((activity) => ({
        ...activity,
        timestamp: activity.timestamp.toISOString(),
      })),
    };
  }
}
