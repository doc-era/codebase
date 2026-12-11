import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import DocumentDate from '../../../../../../database/models/document-date.model';
import Document from '../../../../../../database/models/document.model';
import User from '../../../../../../database/models/user.model';

type Params = {
  organizationId: string;
  documentId: string;
  dateId: string;
  label?: string;
  date?: string;
};

type Response = {
  id: string;
  documentId: string;
  label: string;
  date: string;
  createdBy: {
    id: string;
    firstName: string;
    lastName: string;
  };
  createdAt: string;
};

@Injectable()
export class UpdateDocumentDateUseCase implements IUseCase<Params, Response> {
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
    const { organizationId, documentId, dateId, label, date } = params;

    // Validate document exists and belongs to organization
    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId },
      transaction,
    });

    if (!document) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.documents.notFound');
    }

    // Find the document date
    const documentDate = await this.documentDateModel.findOne({
      where: { id: dateId, documentId },
      transaction,
    });

    if (!documentDate) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.dates.notFound');
    }

    // Update fields if provided
    if (label !== undefined) {
      documentDate.label = label;
    }
    if (date !== undefined) {
      // DATEONLY expects string in YYYY-MM-DD format to avoid timezone issues
      documentDate.date = date as any;
    }

    await documentDate.save({ transaction });

    // Load the created by user for response
    await documentDate.reload({
      include: [
        {
          model: User,
          as: 'createdBy',
          attributes: ['id', 'firstName', 'lastName'],
        },
      ],
      transaction,
    });

    return {
      id: documentDate.id,
      documentId: documentDate.documentId,
      label: documentDate.label,
      date: documentDate.date as unknown as string,
      createdBy: {
        id: documentDate.createdBy.id,
        firstName: documentDate.createdBy.firstName,
        lastName: documentDate.createdBy.lastName,
      },
      createdAt: documentDate.createdAt.toISOString(),
    };
  }
}
