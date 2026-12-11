import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op, Transaction, UniqueConstraintError } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import DocumentFolder from '../../../../../database/models/document-folder.model';
import { AppException } from '../../../../../shared/i18n/app.exception';
import { CreateFolderUseCase } from '../../documents/useCases/folders/create-folder.useCase';
import { withNameSuffix } from './customer-folder-name';
import { FolderCreator } from './folder-creator';

const MAX_ATTEMPTS = 5;
const CANDIDATES_PER_QUERY = 20;

type Params = {
  organizationId: string;
  parentFolderId: string;
  baseName: string;
  creator: FolderCreator;
};

/**
 * Creates a folder under `parentFolderId` named `baseName`, or `"<baseName> (n)"`
 * with the first free n. The unique index on (organization, parent, name)
 * covers trashed folders too, so trashed siblings count as taking a name.
 */
@Injectable()
export class UniqueFolderCreatorService {
  constructor(
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    private readonly sequelize: Sequelize,
    private readonly createFolderUseCase: CreateFolderUseCase,
  ) {}

  /** Returns the new folder's id. Must run inside `transaction`. */
  async create(params: Params, transaction: Transaction): Promise<string> {
    let n = 1;
    for (let attempt = 1; ; attempt++) {
      n = await this.firstFreeSuffix(params, n, transaction);
      const savepoint = `unique_folder_${attempt}`;
      // A plain SAVEPOINT on the caller's transaction (not a nested sequelize
      // transaction): the folder's outbox event registers its afterCommit hook
      // on the caller's transaction, so it is published after the real commit.
      await this.sequelize.query(`SAVEPOINT ${savepoint}`, { transaction });
      try {
        const folder = await this.createFolderUseCase.execute(
          {
            organizationId: params.organizationId,
            parentFolderId: params.parentFolderId,
            name: withNameSuffix(params.baseName, n),
            creator: params.creator,
          },
          transaction,
        );
        await this.sequelize.query(`RELEASE SAVEPOINT ${savepoint}`, {
          transaction,
        });
        return folder.id;
      } catch (error) {
        await this.sequelize.query(`ROLLBACK TO SAVEPOINT ${savepoint}`, {
          transaction,
        });
        const nameClash =
          error instanceof UniqueConstraintError ||
          (error instanceof AppException &&
            error.code === 'errors.folders.nameConflict');
        // A concurrent request took this name: try the next one
        if (!nameClash || attempt >= MAX_ATTEMPTS) throw error;
        n += 1;
      }
    }
  }

  private async firstFreeSuffix(
    params: Params,
    from: number,
    transaction: Transaction,
  ): Promise<number> {
    for (let start = from; ; start += CANDIDATES_PER_QUERY) {
      const candidates = Array.from({ length: CANDIDATES_PER_QUERY }, (_, i) =>
        withNameSuffix(params.baseName, start + i),
      );
      const taken = await this.folderModel.scope('withDeleted').findAll({
        attributes: ['name'],
        where: {
          organizationId: params.organizationId,
          parentFolderId: params.parentFolderId,
          name: { [Op.in]: candidates },
        },
        transaction,
      });
      const takenNames = new Set(taken.map((folder) => folder.name));
      const free = candidates.findIndex((name) => !takenNames.has(name));
      if (free !== -1) return start + free;
    }
  }
}
