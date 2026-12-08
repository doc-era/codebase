import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import DocumentContent from '../../../../../database/models/document-content.model';
import SuggestedDocumentDate from '../../../../../database/models/suggested-document-date.model';
import DocumentVersion from '../../../../../database/models/document-version.model';
import { ParseTextDatesUseCase } from './parse-text-dates.useCase';
import { SuggestedDateStatus } from '../../../../../shared/enums/suggested-date-status.enum';
import { DocumentSuggestedDateCreatedPublisher } from '../events/documentSuggestedDateCreated.publisher';

type Params = {
  documentVersionId: string;
  organizationId: string;
};

type Response = {
  datesFound: number;
  datesSaved: number;
};

@Injectable()
export class ExtractDocumentDatesUseCase implements IUseCase<Params, Response> {
  private readonly logger = new Logger(ExtractDocumentDatesUseCase.name);

  constructor(
    @InjectModel(DocumentContent)
    private readonly documentContentModel: typeof DocumentContent,
    @InjectModel(DocumentVersion)
    private readonly documentVersionModel: typeof DocumentVersion,
    @InjectModel(SuggestedDocumentDate)
    private readonly suggestedDateModel: typeof SuggestedDocumentDate,
    private readonly parseTextDatesUseCase: ParseTextDatesUseCase,
    private readonly documentSuggestedDateCreatedPublisher: DocumentSuggestedDateCreatedPublisher,
  ) {}

  public async execute(
    params: Params,
    transaction?: Transaction,
  ): Promise<Response> {
    const { documentVersionId, organizationId } = params;

    this.logger.log(
      `Starting date extraction for document version ${documentVersionId}`,
    );

    // Get document content
    const documentContent = await this.documentContentModel.findOne({
      where: { documentVersionId },
      transaction,
    });

    if (!documentContent) {
      throw new NotFoundException(
        `Document content not found for version ${documentVersionId}`,
      );
    }

    if (!documentContent.extractedText) {
      this.logger.warn(
        `No extracted text found for document version ${documentVersionId}`,
      );
      return { datesFound: 0, datesSaved: 0 };
    }

    // Get document version to find document ID
    const documentVersion = await this.documentVersionModel.findByPk(
      documentVersionId,
      { transaction },
    );

    if (!documentVersion) {
      throw new NotFoundException(
        `Document version ${documentVersionId} not found`,
      );
    }

    // At-least-once delivery: a version whose suggestions were already
    // saved (by a delivery that committed) is done; don't duplicate them.
    const alreadySuggested = await this.suggestedDateModel.count({
      where: { documentVersionId },
      transaction,
    });

    if (alreadySuggested > 0) {
      this.logger.debug(
        `Dates of document version ${documentVersionId} already suggested`,
      );
      return { datesFound: 0, datesSaved: 0 };
    }

    // Parse dates from text
    const extractedDates = await this.parseTextDatesUseCase.execute({
      text: documentContent.extractedText,
    });

    this.logger.debug(
      `Found ${extractedDates.length} dates in document version ${documentVersionId}`,
    );

    if (extractedDates.length === 0) {
      return { datesFound: 0, datesSaved: 0 };
    }

    // Save suggested dates
    const suggestedDates = await this.suggestedDateModel.bulkCreate(
      extractedDates.map((date) => ({
        documentId: documentVersion.documentId,
        documentVersionId,
        suggestedDate: date.dateString,
        labelSuggestion: date.labelSuggestion,
        contextText: date.contextText,
        confidenceScore: date.confidenceScore,
        status: SuggestedDateStatus.PENDING,
      })),
      { transaction },
    );

    this.logger.debug(
      `Saved ${suggestedDates.length} suggested dates for document version ${documentVersionId}`,
    );

    transaction.afterCommit(async () => {
      await this.documentSuggestedDateCreatedPublisher.execute({
        organizationId,
        documentId: documentVersion.documentId,
        documentVersionId,
        datesCount: suggestedDates.length,
      });
    });

    return {
      datesFound: extractedDates.length,
      datesSaved: suggestedDates.length,
    };
  }
}
