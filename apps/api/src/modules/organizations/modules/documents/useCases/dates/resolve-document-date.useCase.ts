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
  resolved: boolean;
  resolutionNotes?: string;
  resolvedByUserId: string;
};

type Response = {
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
};

@Injectable()
export class ResolveDocumentDateUseCase implements IUseCase<Params, Response> {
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
    const {
      organizationId,
      documentId,
      dateId,
      resolved,
      resolutionNotes,
      resolvedByUserId,
    } = params;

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

    // Update resolution fields
    if (resolved) {
      documentDate.resolved = true;
      documentDate.resolvedAt = new Date();
      documentDate.resolvedByUserId = resolvedByUserId;
      documentDate.resolutionNotes = resolutionNotes || null;
    } else {
      // Clear resolution fields if unresolving
      documentDate.resolved = false;
      documentDate.resolvedAt = null;
      documentDate.resolvedByUserId = null;
      documentDate.resolutionNotes = null;
    }

    await documentDate.save({ transaction });

    // Load the users for response
    await documentDate.reload({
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
      transaction,
    });

    return {
      id: documentDate.id,
      documentId: documentDate.documentId,
      label: documentDate.label,
      date: documentDate.date as unknown as string,
      resolved: documentDate.resolved,
      resolvedAt: documentDate.resolvedAt?.toISOString(),
      resolvedBy: documentDate.resolvedBy
        ? {
            id: documentDate.resolvedBy.id,
            firstName: documentDate.resolvedBy.firstName,
            lastName: documentDate.resolvedBy.lastName,
          }
        : undefined,
      resolutionNotes: documentDate.resolutionNotes || undefined,
      createdBy: {
        id: documentDate.createdBy.id,
        firstName: documentDate.createdBy.firstName,
        lastName: documentDate.createdBy.lastName,
      },
      createdAt: documentDate.createdAt.toISOString(),
    };
  }
}
