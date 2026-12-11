import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import Document from '../../../../../../database/models/document.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import DocumentVersion from '../../../../../../database/models/document-version.model';
import OrganizationMember from '../../../../../../database/models/organization-member.model';
import {
  DocumentVisibility,
  departmentIdsOf,
  departmentsInclude,
} from '../../../../../../shared/utils/document-visibility';

export type TrashItemType = 'document' | 'folder' | 'version';

export {
  DocumentVisibility as TrashVisibility,
  departmentIdsOf,
  departmentsInclude,
} from '../../../../../../shared/utils/document-visibility';

@Injectable()
export class TrashAccessService {
  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    @InjectModel(DocumentVersion)
    private readonly versionModel: typeof DocumentVersion,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
  ) {}

  async forMember(
    organizationId: string,
    userId: string,
    transaction?: Transaction,
  ): Promise<DocumentVisibility> {
    const [member, folders] = await Promise.all([
      this.memberModel.findOne({
        where: { organizationId, userId },
        include: [departmentsInclude()],
        transaction,
      }),
      // Deleted folders still decide what sat inside them. The default scope
      // filters `deletedAt IS NULL` (the model is not paranoid, so
      // `paranoid: false` alone would not include them): drop it.
      this.folderModel.unscoped().findAll({
        where: { organizationId },
        attributes: ['id', 'parentFolderId'],
        include: [departmentsInclude()],
        transaction,
      }),
    ]);

    return new DocumentVisibility(
      member ? new Set(departmentIdsOf(member)) : null,
      new Map(
        folders.map((f) => [
          f.id,
          {
            parentFolderId: f.parentFolderId,
            departmentIds: departmentIdsOf(f),
          },
        ]),
      ),
    );
  }

  /**
   * Throws NotFound (same as a missing item, so nothing is revealed) unless
   * the item is in this organization's trash and visible to the member.
   */
  async assertVisible(
    params: {
      organizationId: string;
      userId: string;
      itemType: TrashItemType;
      itemId: string;
    },
    transaction?: Transaction,
  ): Promise<void> {
    const { organizationId, userId, itemType, itemId } = params;
    const visibility = await this.forMember(
      organizationId,
      userId,
      transaction,
    );
    let visible = false;

    if (itemType === 'folder') {
      const folder = await this.folderModel.scope('onlyDeleted').findOne({
        where: { id: itemId, organizationId },
        attributes: ['id'],
        transaction,
      });
      visible = !!folder && visibility.canSeeFolder(folder.id);
    } else if (itemType === 'document') {
      const doc = await this.documentModel.scope('onlyDeleted').findOne({
        where: { id: itemId, organizationId },
        include: [departmentsInclude()],
        transaction,
      });
      visible =
        !!doc &&
        visibility.canSeeDocument({
          folderId: doc.folderId,
          departmentIds: departmentIdsOf(doc),
        });
    } else if (itemType === 'version') {
      const version = await this.versionModel.scope('onlyDeleted').findOne({
        where: { id: itemId },
        include: [
          {
            model: Document,
            as: 'document',
            where: { organizationId },
            required: true,
            paranoid: false,
            include: [departmentsInclude()],
          },
        ],
        transaction,
      });
      visible =
        !!version &&
        visibility.canSeeDocument({
          folderId: version.document.folderId,
          departmentIds: departmentIdsOf(version.document),
        });
    }

    if (!visible) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.trash.itemNotFound');
    }
  }
}
