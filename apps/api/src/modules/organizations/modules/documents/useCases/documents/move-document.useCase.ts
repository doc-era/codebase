import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import Document from '../../../../../../database/models/document.model';
import DocumentFolder from '../../../../../../database/models/document-folder.model';
import { CheckDocumentAccessUseCase } from '../check-document-access.useCase';
import { CheckFolderAccessUseCase } from '../folders/check-folder-access.useCase';
import { RecalculateDocumentDepartmentsPublisher } from '../../events/recalculate-document-departments.publisher';

type Params = {
  documentId: string;
  organizationId: string;
  userId: string;
  targetFolderId?: string | null;
};

type Response = {
  id: string;
  organizationId: string;
  folderId: string | null;
  name: string;
};

@Injectable()
export class MoveDocumentUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentFolder)
    private readonly folderModel: typeof DocumentFolder,
    private readonly checkDocumentAccessUseCase: CheckDocumentAccessUseCase,
    private readonly checkFolderAccessUseCase: CheckFolderAccessUseCase,
    private readonly sequelize: Sequelize,
    private readonly recalculateDocumentDepartmentsPublisher: RecalculateDocumentDepartmentsPublisher,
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

    const { documentId, organizationId, userId, targetFolderId } = params;

    // Verificar se documento existe
    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId },
      transaction,
    });

    if (!document) {
      throw new NotFoundException('Documento não encontrado');
    }

    // Verificar acesso ao documento
    const documentAccessCheck = await this.checkDocumentAccessUseCase.execute(
      {
        documentId,
        userId,
        organizationId,
      },
      transaction,
    );

    if (!documentAccessCheck.hasAccess) {
      throw new ForbiddenException(
        'Você não tem permissão para mover este documento',
      );
    }

    // Se targetFolderId fornecido, validar pasta destino
    if (targetFolderId) {
      const targetFolder = await this.folderModel.findOne({
        where: { id: targetFolderId, organizationId },
        transaction,
      });

      if (!targetFolder) {
        throw new NotFoundException('Pasta de destino não encontrada');
      }

      // Verificar acesso à pasta destino
      const folderAccessCheck = await this.checkFolderAccessUseCase.execute(
        {
          folderId: targetFolderId,
          userId,
          organizationId,
        },
        transaction,
      );

      if (!folderAccessCheck.hasAccess) {
        throw new ForbiddenException(
          'Você não tem permissão para acessar a pasta de destino',
        );
      }
    }

    // Atualizar folderId do documento
    document.folderId = targetFolderId || null;
    await document.save({ transaction });

    // Emit event to recalculate resolved department IDs after commit
    transaction.afterCommit(async () => {
      await this.recalculateDocumentDepartmentsPublisher.execute({
        documentId: document.id,
        organizationId,
      });
    });

    return {
      id: document.id,
      organizationId: document.organizationId,
      folderId: document.folderId,
      name: document.name,
    };
  }
}
