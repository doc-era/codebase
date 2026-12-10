import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import { CreateFolderUseCase } from '../../../documents/useCases/folders/create-folder.useCase';
import { FolderCreator } from '../../services/folder-creator';

type Params = {
  organizationId: string;
  parentFolderId: string;
  /** Template folder names, in the order they should be created. */
  names: string[];
  /** Who the created folders are attributed to. */
  creator: FolderCreator;
};

/** Ids of the folders this call created. */
type Response = string[];

/**
 * Creates the template's subfolders inside a folder. Create-only: a name is
 * skipped when a live child already has it (ignoring case and surrounding
 * spaces); trashed children are ignored, so a live folder is created next to
 * them. Never renames, moves or deletes anything.
 */
@Injectable()
export class ApplyFolderTemplateUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    private readonly createFolderUseCase: CreateFolderUseCase,
  ) {}

  public async execute(
    params: Params,
    transaction: Transaction,
  ): Promise<Response> {
    const { organizationId, parentFolderId, names, creator } = params;
    if (names.length === 0) return [];

    // Default scope leaves out trashed folders
    const children = await this.folderModel.findAll({
      where: { organizationId, parentFolderId },
      attributes: ['name'],
      transaction,
    });
    const taken = new Set(children.map((c) => c.name.trim().toLowerCase()));

    const created: string[] = [];
    for (const raw of names) {
      const name = raw.trim();
      const key = name.toLowerCase();
      if (!name || taken.has(key)) continue;

      const folder = await this.createFolderUseCase.execute(
        {
          organizationId,
          name,
          parentFolderId,
          creator,
        },
        transaction,
      );
      taken.add(key);
      created.push(folder.id);
    }
    return created;
  }
}
