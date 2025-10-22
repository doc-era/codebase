import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Transaction } from 'sequelize';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import DocumentContent from '../../../../../database/models/document-content.model';
import SuggestedDocumentDate from '../../../../../database/models/suggested-document-date.model';
import DocumentVersion from '../../../../../database/models/document-version.model';
import { ParseTextDatesUseCase } from './parse-text-dates.useCase';
import { SuggestedDateStatus } from '../../../../../shared/enums/suggested-date-status.enum';
import { NotifyDatesSuggestedUseCase } from '../../notifications/useCases/notify-dates-suggested.useCase';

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
    private readonly notifyDatesSuggestedUseCase: NotifyDatesSuggestedUseCase,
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

    // Parse dates from text
    const extractedDates = await this.parseTextDatesUseCase.execute({
      text: documentContent.extractedText,
    });

    this.logger.log(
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

    this.logger.log(
      `Saved ${suggestedDates.length} suggested dates for document version ${documentVersionId}`,
    );

    // Send notification to document creator
    try {
      await this.notifyDatesSuggestedUseCase.execute(
        {
          organizationId,
          documentId: documentVersion.documentId,
          documentVersionId,
          datesCount: suggestedDates.length,
        },
        transaction,
      );

      this.logger.log(
        `Sent dates suggested notification for document ${documentVersion.documentId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send dates suggested notification: ${error.message}`,
        error.stack,
      );
      // Don't fail the whole operation if notification fails
    }

    return {
      datesFound: extractedDates.length,
      datesSaved: suggestedDates.length,
    };
  }
}
