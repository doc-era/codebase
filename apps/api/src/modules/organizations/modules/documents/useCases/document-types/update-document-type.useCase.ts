import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import { DocumentType } from '../../../../../../database/models/document-type.model';

type Params = {
  id: string;
  organizationId: string;
  name?: string;
};

type Response = {
  id: string;
  organizationId: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
};

@Injectable()
export class UpdateDocumentTypeUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(DocumentType)
    private readonly documentTypeModel: typeof DocumentType,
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

    const { id, organizationId, name } = params;

    // Find document type
    const documentType = await this.documentTypeModel.findOne({
      where: {
        id,
        organizationId,
      },
      transaction,
    });

    if (!documentType) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.documentTypes.notFound',
      );
    }

    // If name is being updated, check for conflicts
    if (name && name.trim() !== documentType.name) {
      const existingType = await this.documentTypeModel.findOne({
        where: {
          organizationId,
          name: name.trim(),
        },
        transaction,
      });

      if (existingType) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'errors.documentTypes.nameConflict',
        );
      }

      documentType.name = name.trim();
    }

    await documentType.save({ transaction });

    return {
      id: documentType.id,
      organizationId: documentType.organizationId,
      name: documentType.name,
      createdAt: documentType.createdAt,
      updatedAt: documentType.updatedAt,
    };
  }
}
