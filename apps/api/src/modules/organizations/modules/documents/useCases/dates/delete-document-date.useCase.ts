import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import DocumentDate from '../../../../../../database/models/document-date.model';
import Document from '../../../../../../database/models/document.model';

type Params = {
  organizationId: string;
  documentId: string;
  dateId: string;
};

type Response = {
  success: boolean;
};

@Injectable()
export class DeleteDocumentDateUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(DocumentDate)
    private readonly documentDateModel: typeof DocumentDate,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { organizationId, documentId, dateId } = params;

    // Validate document exists and belongs to organization
    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId },
      transaction,
    });

    if (!document) {
      throw new NotFoundException('Documento não encontrado');
    }

    // Find the document date
    const documentDate = await this.documentDateModel.findOne({
      where: { id: dateId, documentId },
      transaction,
    });

    if (!documentDate) {
      throw new NotFoundException('Data do documento não encontrada');
    }

    // Delete the document date
    await documentDate.destroy({ transaction });

    return { success: true };
  }
}
