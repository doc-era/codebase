import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction, Op, literal } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import { Sequelize } from 'sequelize-typescript';
import { loadDocumentVisibility } from '../../../../../../shared/utils/document-visibility.loader';
import Document from '../../../../../../database/models/document.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import DocumentDate from '../../../../../../database/models/document-date.model';
import User from '../../../../../../database/models/user.model';
import {
  ContentCreatorDto,
  customerAccountCreatorInclude,
  toContentCreator,
} from '../../../../../../shared/utils/content-creator';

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
  /** Who did it: a member, or a client through the portal. */
  user: ContentCreatorDto | null;
  metadata?: any;
};

type Response = {
  activities: Array<{
    id: string;
    type: 'document_created' | 'version_uploaded' | 'date_resolved';
    documentId: string;
    documentName: string;
    timestamp: string;
    user: ContentCreatorDto | null;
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
    private readonly sequelize: Sequelize,
  ) {}

  /**
   * Each source returns only its newest `limit` rows the user may see
   * (visibility filter in SQL), which is all the merged top `limit` needs.
   */
  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { organizationId, userId, limit, days } = params;

    // Same rule as the documents page: the document's departments and every
    // folder above it must be visible to the member.
    const visibility = await loadDocumentVisibility(
      this.sequelize,
      organizationId,
      userId,
      transaction,
    );
    const escape = (value: string) => this.sequelize.escape(value);
    const accessibleDocument = (alias: string) =>
      literal(
        visibility.documentSql(
          { documentId: `"${alias}"."id"`, folderId: `"${alias}"."folder_id"` },
          escape,
        ),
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
            customerAccountCreatorInclude('createdByCustomerAccount'),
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
            customerAccountCreatorInclude('uploadedByCustomerAccount'),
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
        user: toContentCreator(doc.createdBy, doc.createdByCustomerAccount),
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
        user: toContentCreator(
          version.uploadedBy,
          version.uploadedByCustomerAccount,
        ),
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
          user: toContentCreator(date.resolvedBy, null),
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
