import { Injectable, Logger } from '@nestjs/common';
import { DoceraSubscribe } from '../../../../events/docera-subscribe.decorator';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { DOCUMENT_EXCHANGE } from '../../../../events/exchanges';
import { DocumentVersionCreatedPublisherParams } from './documentVersionCreated.publisher';
import { ExtractExistingSignaturesUseCase } from '../useCases/signatures/extract-existing-signatures.useCase';

type Response = void;

/**
 * Listener for document.version.created event
 *
 * Extracts existing digital signatures from PDF documents when a new version is uploaded.
 * Processes async to avoid blocking the upload process.
 * Only processes PDF files, silently skips others.
 */
@Injectable()
export class DocumentVersionCreatedSignatureExtractionListener
  implements IUseCase<DocumentVersionCreatedPublisherParams, Response>
{
  private readonly logger = new Logger(
    DocumentVersionCreatedSignatureExtractionListener.name,
  );

  constructor(
    private readonly extractExistingSignaturesUseCase: ExtractExistingSignaturesUseCase,
  ) {}

  @DoceraSubscribe({
    exchange: DOCUMENT_EXCHANGE,
    routingKey: 'document.version.created',
    queue: 'document.version.signature-extraction',
  })
  public async execute(
    params: DocumentVersionCreatedPublisherParams,
  ): Promise<Response> {
    const { documentVersionId, storageFileId, organizationId, mimeType } =
      params;

    this.logger.log(
      `Processing signature extraction for document version ${documentVersionId}`,
    );

    // Only process PDF files
    if (mimeType !== 'application/pdf') {
      this.logger.debug(
        `Skipping signature extraction - file is not a PDF (${mimeType})`,
      );
      return;
    }

    try {
      const result = await this.extractExistingSignaturesUseCase.execute({
        documentVersionId,
        storageFileId,
        organizationId,
      });

      if (result.signaturesFound > 0) {
        this.logger.debug(
          `Successfully extracted ${result.signaturesSaved}/${result.signaturesFound} signature(s) ` +
            `from document version ${documentVersionId}`,
        );

        if (result.errors.length > 0) {
          this.logger.warn(
            `Some errors occurred during signature extraction: ${result.errors.join(', ')}`,
          );
        }
      } else {
        this.logger.debug(
          `No signatures found in document version ${documentVersionId}`,
        );
      }
    } catch (error) {
      // Log error but don't throw to avoid retries
      // Signature extraction is a supplementary feature and shouldn't block the upload
      this.logger.error(
        `Failed to extract signatures from document version ${documentVersionId}`,
        error.stack,
      );
    }
  }
}
