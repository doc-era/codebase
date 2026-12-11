import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import { DocumentType } from '../../../../../../database/models/document-type.model';
import { DocumentDocumentType } from '../../../../../../database/models/document-document-type.model';
import Document from '../../../../../../database/models/document.model';

type Params = {
  organizationId: string;
  documentId: string;
  documentTypeIds: string[];
  assignedByMemberId: string;
};

type Response = {
  success: boolean;
  assignedTypes: Array<{
    id: string;
    name: string;
  }>;
};

@Injectable()
export class AssignDocumentTypesUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(DocumentType)
    private readonly documentTypeModel: typeof DocumentType,
    @InjectModel(DocumentDocumentType)
    private readonly documentDocumentTypeModel: typeof DocumentDocumentType,
    private readonly sequelize: Sequelize,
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

    const { organizationId, documentId, documentTypeIds, assignedByMemberId } =
      params;

    // Validate document exists and belongs to organization
    const document = await this.documentModel.findOne({
      where: {
        id: documentId,
        organizationId,
      },
      transaction,
    });

    if (!document) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.documents.notFound');
    }

    // Validate all document types exist and belong to organization
    if (documentTypeIds.length > 0) {
      const documentTypes = await this.documentTypeModel.findAll({
        where: {
          id: documentTypeIds,
          organizationId,
        },
        transaction,
      });

      if (documentTypes.length !== documentTypeIds.length) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'errors.documents.invalidDocumentTypes',
        );
      }
    }

    // Remove all existing assignments for this document
    await this.documentDocumentTypeModel.destroy({
      where: {
        documentId,
      },
      transaction,
    });

    // Create new assignments
    const assignedTypes: Array<{ id: string; name: string }> = [];

    if (documentTypeIds.length > 0) {
      for (const typeId of documentTypeIds) {
        await this.documentDocumentTypeModel.create(
          {
            documentId,
            documentTypeId: typeId,
            assignedAt: new Date(),
            assignedByMemberId,
          },
          { transaction },
        );
      }

      // Fetch the types to return their names
      const types = await this.documentTypeModel.findAll({
        where: {
          id: documentTypeIds,
        },
        transaction,
      });

      assignedTypes.push(
        ...types.map((type) => ({
          id: type.id,
          name: type.name,
        })),
      );
    }

    return {
      success: true,
      assignedTypes,
    };
  }
}
