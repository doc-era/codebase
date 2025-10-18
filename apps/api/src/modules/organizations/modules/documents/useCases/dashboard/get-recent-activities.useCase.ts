import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction, Op } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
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

    // Calculate cutoff date
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);

    // Get recent documents created
    const recentDocuments = await this.documentModel.findAll({
      where: {
        organizationId,
        createdAt: { [Op.gte]: cutoffDate },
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
          model: User,
          as: 'createdBy',
          attributes: ['id', 'firstName', 'lastName'],
        },
      ],
      order: [['createdAt', 'DESC']],
      transaction,
    });

    // Get recent versions uploaded
    const allRecentVersions = await this.versionModel.findAll({
      where: {
        createdAt: { [Op.gte]: cutoffDate },
      },
      include: [
        {
          model: Document,
          as: 'document',
          where: { organizationId },
          required: true,
          include: [
            {
              model: OrganizationDepartment,
              as: 'departments',
              through: { attributes: [] },
              required: false,
            },
          ],
        },
        {
          model: User,
          as: 'uploadedBy',
          attributes: ['id', 'firstName', 'lastName'],
        },
      ],
      order: [['createdAt', 'DESC']],
      transaction,
    });

    // Filter versions by accessible documents
    const recentVersions = allRecentVersions.filter((version) => {
      const doc = version.document;
      if (!doc) return false;
      if (doc.departments.length === 0) return true;
      return doc.departments.some((dept) =>
        userDepartmentIds.includes(dept.id),
      );
    });

    // Get recent dates resolved
    const allRecentResolvedDates = await this.documentDateModel.findAll({
      where: {
        resolved: true,
        resolvedAt: { [Op.gte]: cutoffDate },
      },
      include: [
        {
          model: Document,
          as: 'document',
          where: { organizationId },
          required: true,
          include: [
            {
              model: OrganizationDepartment,
              as: 'departments',
              through: { attributes: [] },
              required: false,
            },
          ],
        },
        {
          model: User,
          as: 'resolvedBy',
          attributes: ['id', 'firstName', 'lastName'],
        },
      ],
      order: [['resolvedAt', 'DESC']],
      transaction,
    });

    // Filter dates by accessible documents
    const recentResolvedDates = allRecentResolvedDates.filter((date) => {
      const doc = date.document;
      if (!doc) return false;
      if (doc.departments.length === 0) return true;
      return doc.departments.some((dept) =>
        userDepartmentIds.includes(dept.id),
      );
    });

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
