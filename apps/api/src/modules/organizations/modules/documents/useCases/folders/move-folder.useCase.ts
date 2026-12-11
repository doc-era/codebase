import { withFolderNameConflict } from './folder-name-conflict';
import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import { CheckFolderAccessUseCase } from './check-folder-access.useCase';
import { RecalculateFolderDepartmentsPublisher } from '../../events/recalculate-folder-departments.publisher';

type Params = {
  folderId: string;
  organizationId: string;
  userId: string;
  targetParentFolderId?: string | null;
};

type Response = {
  id: string;
  organizationId: string;
  parentFolderId: string | null;
  name: string;
};

@Injectable()
export class MoveFolderUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    private readonly checkFolderAccessUseCase: CheckFolderAccessUseCase,
    private readonly sequelize: Sequelize,
    private readonly recalculateFolderDepartmentsPublisher: RecalculateFolderDepartmentsPublisher,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    if (!transaction) {
      return this.sequelize.transaction(async (transaction) => {
        return this.execute(params, transaction);
      });
    }

    const { folderId, organizationId, userId, targetParentFolderId } = params;

    // Verificar se pasta existe
    const folder = await this.folderModel.findOne({
      where: { id: folderId, organizationId },
      transaction,
    });

    if (!folder) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.documents.folderNotFound',
      );
    }

    // Não permitir mover para o mesmo local
    if (folder.parentFolderId === (targetParentFolderId || null)) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.folders.alreadyHere',
      );
    }

    // Verificar acesso à pasta
    const folderAccessCheck = await this.checkFolderAccessUseCase.execute(
      {
        folderId,
        userId,
        organizationId,
      },
      transaction,
    );

    if (!folderAccessCheck.hasAccess) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'errors.folders.noPermissionMove',
      );
    }

    // Se targetParentFolderId fornecido, validar pasta destino
    if (targetParentFolderId) {
      const targetFolder = await this.folderModel.findOne({
        where: { id: targetParentFolderId, organizationId },
        transaction,
      });

      if (!targetFolder) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'errors.documents.targetFolderNotFound',
        );
      }

      // Não permitir mover para dentro de si mesma
      if (targetParentFolderId === folderId) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.folders.moveIntoSelf',
        );
      }

      // Verificar se targetParentFolderId não é descendente de folderId
      const isDescendant = await this.checkIsDescendant(
        targetParentFolderId,
        folderId,
        organizationId,
        transaction,
      );

      if (isDescendant) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.folders.moveIntoDescendant',
        );
      }

      // Verificar acesso à pasta destino
      const targetAccessCheck = await this.checkFolderAccessUseCase.execute(
        {
          folderId: targetParentFolderId,
          userId,
          organizationId,
        },
        transaction,
      );

      if (!targetAccessCheck.hasAccess) {
        throw new AppException(
          HttpStatus.FORBIDDEN,
          'errors.documents.noPermissionTargetFolder',
        );
      }
    }

    // Atualizar parentFolderId da pasta
    folder.parentFolderId = targetParentFolderId || null;
    await withFolderNameConflict(() => folder.save({ transaction }));

    // Emit event to recalculate resolved department IDs after commit
    // Propagate to all children since moving changes hierarchy
    await this.recalculateFolderDepartmentsPublisher.execute(
      {
        folderId: folder.id,
        organizationId,
        propagateToChildren: true, // Propagate to entire subtree
      },
      transaction,
    );

    return {
      id: folder.id,
      organizationId: folder.organizationId,
      parentFolderId: folder.parentFolderId,
      name: folder.name,
    };
  }

  /**
   * Verifica se uma pasta é descendente de outra (para prevenir ciclos)
   */
  private async checkIsDescendant(
    candidateId: string,
    ancestorId: string,
    organizationId: string,
    transaction: Transaction,
  ): Promise<boolean> {
    let currentId: string | null = candidateId;

    while (currentId) {
      if (currentId === ancestorId) {
        return true;
      }

      const folder = await this.folderModel.findOne({
        where: { id: currentId, organizationId },
        attributes: ['parentFolderId'],
        transaction,
      });

      if (!folder) {
        break;
      }

      currentId = folder.parentFolderId;
    }

    return false;
  }
}
