import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { literal, Op, Order } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../../database/models/document.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import User from '../../../../../../database/models/user.model';
import { TrashAccessService } from './trash-access.service';

interface Params {
  organizationId: string;
  /** Only items this member could see before they were deleted are listed. */
  userId: string;
  page?: number;
  limit?: number;
  type?: 'document' | 'folder' | 'version' | 'all';
}

type TrashItem = {
  id: string;
  /** Null for versions: the client labels them from `versionNumber`. */
  name: string | null;
  type: 'document' | 'folder' | 'version';
  deletedAt: Date;
  deletedBy: { id: string; name: string };
  daysUntilPermanentDelete: number;
  path?: string;
  // Para versões
  documentName?: string;
  versionNumber?: number;
};

type Response = {
  items: TrashItem[];
  total: number;
  page: number;
  totalPages: number;
};

const NEWEST_DELETED_FIRST: Order = [
  ['deletedAt', 'DESC'],
  ['id', 'DESC'],
];

@Injectable()
export class ListTrashUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(ListTrashUseCase.name);

  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    private readonly trashAccess: TrashAccessService,
  ) {}

  /**
   * Visibility and pagination run in SQL. Each source returns at most
   * page * limit rows (newest first), which is enough to cut the requested
   * page out of the merged list; totals come from count queries.
   */
  public async execute(params: Params): Promise<Response> {
    const {
      organizationId,
      userId,
      page = 1,
      limit = 20,
      type = 'all',
    } = params;
    const visibility = await this.trashAccess.forMember(organizationId, userId);
    const escape = (value: string) =>
      this.documentModel.sequelize!.escape(value);
    const window = page * limit;

    const sources: Promise<{ items: TrashItem[]; total: number }>[] = [];

    if (type === 'document' || type === 'all') {
      const visible = visibility.documentSql(
        { documentId: '"Document"."id"', folderId: '"Document"."folder_id"' },
        escape,
      );
      const where = () => ({ organizationId, [Op.and]: [literal(visible)] });
      const scoped = this.documentModel.scope('onlyDeleted');
      sources.push(
        Promise.all([
          scoped.findAll({
            where: where(),
            include: [
              {
                model: OrganizationMember,
                as: 'deletedBy',
                include: [{ model: User, as: 'user' }],
              },
              { model: DocumentFolder, as: 'folder', required: false },
            ],
            order: NEWEST_DELETED_FIRST,
            limit: window,
          }),
          scoped.count({ where: where() }),
        ]).then(([documents, total]) => ({
          total,
          items: documents.map((doc) => ({
            id: doc.id,
            name: doc.name,
            type: 'document' as const,
            deletedAt: doc.deletedAt!,
            deletedBy: {
              id: doc.deletedBy.id,
              name: `${doc.deletedBy.user.firstName} ${doc.deletedBy.user.lastName}`,
            },
            daysUntilPermanentDelete: this.calculateDaysUntilDelete(
              doc.deletedAt!,
            ),
            path: this.buildPath(doc.folder),
          })),
        })),
      );
    }

    if (type === 'folder' || type === 'all') {
      const visible = visibility.folderSql('"DocumentFolder"."id"', escape);
      const where = () => ({ organizationId, [Op.and]: [literal(visible)] });
      const scoped = this.folderModel.scope('onlyDeleted');
      sources.push(
        Promise.all([
          scoped.findAll({
            where: where(),
            include: [
              {
                model: OrganizationMember,
                as: 'deletedBy',
                include: [{ model: User, as: 'user' }],
              },
            ],
            order: NEWEST_DELETED_FIRST,
            limit: window,
          }),
          scoped.count({ where: where() }),
        ]).then(([folders, total]) => ({
          total,
          items: folders.map((folder) => ({
            id: folder.id,
            name: folder.name,
            type: 'folder' as const,
            deletedAt: folder.deletedAt!,
            deletedBy: {
              id: folder.deletedBy.id,
              name: `${folder.deletedBy.user.firstName} ${folder.deletedBy.user.lastName}`,
            },
            daysUntilPermanentDelete: this.calculateDaysUntilDelete(
              folder.deletedAt!,
            ),
          })),
        })),
      );
    }

    if (type === 'version' || type === 'all') {
      // Only show versions whose parent document is NOT deleted
      const documentInclude = {
        model: Document,
        as: 'document',
        where: { organizationId, deletedAt: null }, // Document must be active
        required: true,
      };
      const visible = visibility.documentSql(
        { documentId: '"document"."id"', folderId: '"document"."folder_id"' },
        escape,
      );
      const where = () => ({ [Op.and]: [literal(visible)] });
      const scoped = this.versionModel.scope('onlyDeleted');
      sources.push(
        Promise.all([
          scoped.findAll({
            where: where(),
            include: [documentInclude, { model: User, as: 'deletedBy' }],
            order: NEWEST_DELETED_FIRST,
            limit: window,
          }),
          scoped.count({
            where: where(),
            include: [{ ...documentInclude, attributes: [] }],
          }),
        ]).then(([versions, total]) => ({
          total,
          items: versions.map((version) => ({
            id: version.id,
            name: null,
            type: 'version' as const,
            deletedAt: version.deletedAt!,
            deletedBy: {
              id: version.deletedBy.id,
              name: `${version.deletedBy.firstName} ${version.deletedBy.lastName}`,
            },
            daysUntilPermanentDelete: this.calculateDaysUntilDelete(
              version.deletedAt!,
            ),
            documentName: version.document.name,
            versionNumber: version.versionNumber,
          })),
        })),
      );
    }

    const results = await Promise.all(sources);
    const total = results.reduce((sum, r) => sum + r.total, 0);

    // Sort by deletedAt DESC (stable: documents, folders, versions on ties)
    const items = results.flatMap((r) => r.items);
    items.sort((a, b) => b.deletedAt.getTime() - a.deletedAt.getTime());

    // Paginate
    const startIndex = (page - 1) * limit;
    const paginatedItems = items.slice(startIndex, startIndex + limit);

    return {
      items: paginatedItems,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    };
  }

  private calculateDaysUntilDelete(deletedAt: Date): number {
    const now = new Date();
    const thirtyDaysFromDeletion = new Date(deletedAt);
    thirtyDaysFromDeletion.setDate(thirtyDaysFromDeletion.getDate() + 30);

    const diffTime = thirtyDaysFromDeletion.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    return Math.max(0, diffDays);
  }

  private buildPath(folder: DocumentFolder | null): string {
    if (!folder) return '';

    // Simple path building - could be enhanced with recursive path building
    return folder.name;
  }
}
