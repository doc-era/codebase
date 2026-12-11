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
};

type Response = {
  success: boolean;
};

@Injectable()
export class DeleteDocumentTypeUseCase implements IUseCase<Params, Response> {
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

    const { id, organizationId } = params;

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

    // Delete document type (CASCADE will handle relations)
    await documentType.destroy({ transaction });

    return {
      success: true,
    };
  }
}
