import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../../database/models/document.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import User from '../../../../../../database/models/user.model';
import {
  TrashAccessService,
  departmentIdsOf,
  departmentsInclude,
} from './trash-access.service';

interface Params {
  organizationId: string;
  /** Only items this member could see before they were deleted are listed. */
  userId: string;
  page?: number;
  limit?: number;
  type?: 'document' | 'folder' | 'version' | 'all';
}

type Response = {
  items: Array<{
    id: string;
    name: string;
    type: 'document' | 'folder' | 'version';
    deletedAt: Date;
    deletedBy: { id: string; name: string };
    daysUntilPermanentDelete: number;
    path?: string;
    // Para versões
    documentName?: string;
    versionNumber?: number;
  }>;
  total: number;
  page: number;
  totalPages: number;
};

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

  public async execute(params: Params): Promise<Response> {
    const {
      organizationId,
      userId,
      page = 1,
      limit = 20,
      type = 'all',
    } = params;
    const visibility = await this.trashAccess.forMember(organizationId, userId);

    const items = [];

    if (type === 'document' || type === 'all') {
      const documents = await this.documentModel.scope('onlyDeleted').findAll({
        where: { organizationId },
        include: [
          departmentsInclude(),
          {
            model: OrganizationMember,
            as: 'deletedBy',
            include: [{ model: User, as: 'user' }],
          },
          { model: DocumentFolder, as: 'folder', required: false },
        ],
        order: [['deletedAt', 'DESC']],
      });

      items.push(
        ...documents
          .filter((doc) =>
            visibility.canSeeDocument({
              folderId: doc.folderId,
              departmentIds: departmentIdsOf(doc),
            }),
          )
          .map((doc) => ({
            id: doc.id,
            name: doc.name,
            type: 'document' as const,
            deletedAt: doc.deletedAt,
            deletedBy: {
              id: doc.deletedBy.id,
              name: `${doc.deletedBy.user.firstName} ${doc.deletedBy.user.lastName}`,
            },
            daysUntilPermanentDelete: this.calculateDaysUntilDelete(
              doc.deletedAt,
            ),
            path: this.buildPath(doc.folder),
          })),
      );
    }

    if (type === 'folder' || type === 'all') {
      const folders = await this.folderModel.scope('onlyDeleted').findAll({
        where: { organizationId },
        include: [
          {
            model: OrganizationMember,
            as: 'deletedBy',
            include: [{ model: User, as: 'user' }],
          },
        ],
        order: [['deletedAt', 'DESC']],
      });

      items.push(
        ...folders
          .filter((folder) => visibility.canSeeFolder(folder.id))
          .map((folder) => ({
            id: folder.id,
            name: folder.name,
            type: 'folder' as const,
            deletedAt: folder.deletedAt,
            deletedBy: {
              id: folder.deletedBy.id,
              name: `${folder.deletedBy.user.firstName} ${folder.deletedBy.user.lastName}`,
            },
            daysUntilPermanentDelete: this.calculateDaysUntilDelete(
              folder.deletedAt,
            ),
          })),
      );
    }

    if (type === 'version' || type === 'all') {
      // Only show versions whose parent document is NOT deleted
      const versions = await this.versionModel.scope('onlyDeleted').findAll({
        include: [
          {
            model: Document,
            as: 'document',
            where: { organizationId, deletedAt: null }, // Document must be active
            required: true,
            include: [departmentsInclude()],
          },
          {
            model: User,
            as: 'deletedBy',
          },
        ],
        order: [['deletedAt', 'DESC']],
      });

      items.push(
        ...versions
          .filter((version) =>
            visibility.canSeeDocument({
              folderId: version.document.folderId,
              departmentIds: departmentIdsOf(version.document),
            }),
          )
          .map((version) => ({
            id: version.id,
            name: `Versão ${version.versionNumber}`,
            type: 'version' as const,
            deletedAt: version.deletedAt,
            deletedBy: {
              id: version.deletedBy.id,
              name: `${version.deletedBy.firstName} ${version.deletedBy.lastName}`,
            },
            daysUntilPermanentDelete: this.calculateDaysUntilDelete(
              version.deletedAt,
            ),
            documentName: version.document.name,
            versionNumber: version.versionNumber,
          })),
      );
    }

    // Sort by deletedAt DESC
    items.sort((a, b) => b.deletedAt.getTime() - a.deletedAt.getTime());

    // Paginate
    const startIndex = (page - 1) * limit;
    const paginatedItems = items.slice(startIndex, startIndex + limit);

    return {
      items: paginatedItems,
      total: items.length,
      page,
      totalPages: Math.ceil(items.length / limit),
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
