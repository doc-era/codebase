import { Injectable, Logger } from '@nestjs/common';
import { DoceraSubscribe } from '../../../../events/docera-subscribe.decorator';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';
import { DocumentVersionCreatedPublisherParams } from './documentVersionCreated.publisher';
import { CheckPdfProtectionUseCase } from '../useCases/documents/check-pdf-protection.useCase';

type Response = void;

/**
 * Listener for document.version.created event
 *
 * Checks if a PDF document is password-protected when a new version is uploaded.
 * This runs independently of the OCR product and is available to all users.
 * Processes async to avoid blocking the upload process.
 * Only processes PDF files, silently skips others.
 */
@Injectable()
export class DocumentVersionCreatedPdfProtectionListener
  implements IUseCase<DocumentVersionCreatedPublisherParams, Response>
{
  private readonly logger = new Logger(
    DocumentVersionCreatedPdfProtectionListener.name,
  );

  constructor(
    private readonly checkPdfProtectionUseCase: CheckPdfProtectionUseCase,
  ) {}

  @DoceraSubscribe({
    exchange: DOCUMENT_EXCHANGE,
    routingKey: 'document.version.created',
    queue: 'document.version.pdf-protection-check',
  })
  public async execute(
    params: DocumentVersionCreatedPublisherParams,
  ): Promise<Response> {
    const { documentVersionId, storageFileId, mimeType } = params;

    this.logger.log(
      `Processing PDF protection check for document version ${documentVersionId}`,
    );

    // Only process PDF files
    if (mimeType !== 'application/pdf') {
      this.logger.debug(
        `Skipping PDF protection check - file is not a PDF (${mimeType})`,
      );
      return;
    }

    try {
      await this.checkPdfProtectionUseCase.execute({
        documentVersionId,
        storageFileId,
      });

      this.logger.debug(
        `Successfully checked PDF protection for document version ${documentVersionId}`,
      );
    } catch (error) {
      // Log error but don't throw to avoid retries
      // PDF protection check is a supplementary feature and shouldn't block the upload
      this.logger.error(
        `Failed to check PDF protection for document version ${documentVersionId}`,
        error.stack,
      );
    }
  }
}
