import { Injectable, HttpStatus } from '@nestjs/common';
import { AppException } from '../../../../../../shared/i18n/app.exception';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../../shared/useCases/use_case.interface';
import SuggestedDocumentDate from '../../../../../../database/models/suggested-document-date.model';
import DocumentDate from '../../../../../../database/models/document-date.model';
import { SuggestedDateStatus } from '../../../../../../shared/enums/suggested-date-status.enum';
import { Sequelize } from 'sequelize-typescript';
import { CheckDocumentAccessUseCase } from '../check-document-access.useCase';

type Params = {
  suggestedDateId: string;
  organizationId: string;
  userId: string;
  customLabel?: string; // Allow user to edit the label
};

type Response = {
  suggestedDateId: string;
  documentDateId: string;
  acceptedAt: Date;
};

@Injectable()
export class AcceptSuggestedDateUseCase implements IUseCase<Params, Response> {
  constructor(
    @InjectModel(SuggestedDocumentDate)
    private readonly suggestedDateModel: typeof SuggestedDocumentDate,
    @InjectModel(DocumentDate)
    private readonly documentDateModel: typeof DocumentDate,
    private readonly sequelize: Sequelize,
    private readonly checkDocumentAccessUseCase: CheckDocumentAccessUseCase,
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

    const { suggestedDateId, organizationId, userId, customLabel } = params;

    // Find the suggested date
    const suggestedDate = await this.suggestedDateModel.findByPk(
      suggestedDateId,
      { transaction },
    );

    if (!suggestedDate) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'errors.dates.suggestedNotFound',
        { id: suggestedDateId },
      );
    }

    // Check if the user has access to the document
    const hasAccess = await this.checkDocumentAccessUseCase.execute({
      documentId: suggestedDate.documentId,
      userId,
      organizationId,
    });

    if (!hasAccess.hasAccess) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        hasAccess.reasonCode ??
          'errors.documents.access.noPermissionAcceptSuggestedDate',
      );
    }

    // Check if already accepted or rejected
    if (suggestedDate.status !== SuggestedDateStatus.PENDING) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'errors.dates.suggestedAlreadyHandled',
        { status: suggestedDate.status },
      );
    }

    // Create document date
    const documentDate = await this.documentDateModel.create(
      {
        documentId: suggestedDate.documentId,
        label: customLabel || suggestedDate.labelSuggestion,
        date: suggestedDate.suggestedDate as any,
        createdByUserId: userId,
      },
      { transaction },
    );

    // Update suggested date status
    const acceptedAt = new Date();
    await suggestedDate.update(
      {
        status: SuggestedDateStatus.ACCEPTED,
        acceptedAt,
        acceptedByUserId: userId,
      },
      { transaction },
    );

    return {
      suggestedDateId: suggestedDate.id,
      documentDateId: documentDate.id,
      acceptedAt,
    };
  }
}
