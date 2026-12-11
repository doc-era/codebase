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
};

type Response = {
  dates: Array<{
    id: string;
    documentId: string;
    label: string;
    date: string;
    resolved: boolean;
    resolvedAt?: string;
    resolvedBy?: {
      id: string;
      firstName: string;
      lastName: string;
    };
    resolutionNotes?: string;
    createdBy: {
      id: string;
      firstName: string;
      lastName: string;
    };
    createdAt: string;
  }>;
};

@Injectable()
export class ListDocumentDatesUseCase implements IUseCase<Params, Response> {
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
    const { organizationId, documentId } = params;

    // Validate document exists and belongs to organization
    const document = await this.documentModel.findOne({
      where: { id: documentId, organizationId },
      transaction,
    });

    if (!document) {
      throw new AppException(HttpStatus.NOT_FOUND, 'errors.documents.notFound');
    }

    // Get all dates for the document
    const documentDates = await this.documentDateModel.findAll({
      where: { documentId },
      include: [
        {
          model: User,
          as: 'createdBy',
          attributes: ['id', 'firstName', 'lastName'],
        },
        {
          model: User,
          as: 'resolvedBy',
          attributes: ['id', 'firstName', 'lastName'],
          required: false,
        },
      ],
      // Order by resolved (pendentes first), then by date ascending
      order: [
        ['resolved', 'ASC'],
        ['date', 'ASC'],
      ],
      transaction,
    });

    return {
      dates: documentDates.map((docDate) => ({
        id: docDate.id,
        documentId: docDate.documentId,
        label: docDate.label,
        date: docDate.date as unknown as string,
        resolved: docDate.resolved,
        resolvedAt: docDate.resolvedAt?.toISOString(),
        resolvedBy: docDate.resolvedBy
          ? {
              id: docDate.resolvedBy.id,
              firstName: docDate.resolvedBy.firstName,
              lastName: docDate.resolvedBy.lastName,
            }
          : undefined,
        resolutionNotes: docDate.resolutionNotes || undefined,
        createdBy: {
          id: docDate.createdBy.id,
          firstName: docDate.createdBy.firstName,
          lastName: docDate.createdBy.lastName,
        },
        createdAt: docDate.createdAt.toISOString(),
      })),
    };
  }
}
