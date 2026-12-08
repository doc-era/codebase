import { Injectable, Logger } from '@nestjs/common';
import { DoceraSubscribe } from '../../../../events/docera-subscribe.decorator';
import { GenerateSignedDocumentUseCase } from '../useCases/generate-signed-document.useCase';
import { SIGNATURE_EXCHANGE } from '../../../../events/exchanges';

interface SignatureRequestCompletedEvent {
  signatureRequestId: string;
  documentId: string;
  organizationId: string;
  completedAt: string;
}

/**
 * Consumer for signature-request.completed events
 * Generates signed document version when all signatures are collected
 * The use case will automatically publish signed-document.generated event
 */
@Injectable()
export class SignatureRequestCompletedConsumer {
  private readonly logger = new Logger(SignatureRequestCompletedConsumer.name);

  constructor(
    private readonly generateSignedDocumentUseCase: GenerateSignedDocumentUseCase,
  ) {}

  @DoceraSubscribe({
    exchange: SIGNATURE_EXCHANGE,
    routingKey: 'signature-request.completed',
    queue: 'signature-request-completed',
  })
  public async handleSignatureRequestCompleted(
    event: SignatureRequestCompletedEvent,
  ): Promise<void> {
    this.logger.log(
      `Received signature-request.completed event for request ${event.signatureRequestId}`,
    );

    const result = await this.generateSignedDocumentUseCase.execute({
      signatureRequestId: event.signatureRequestId,
    });

    this.logger.debug(
      `Successfully generated signed document version ${result.signedDocumentVersion.id} for request ${event.signatureRequestId}`,
    );
  }
}
