import { Injectable, Logger } from '@nestjs/common';
import { DoceraSubscribe } from '../../../../events/docera-subscribe.decorator';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/sequelize';
import { SIGNATURE_EXCHANGE } from '../../../../events/exchanges';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import Organization from '../../../../../database/models/organization.model';
import { InternalSignedDocumentReadyEmailUseCase } from '../../../../email/emails/internalSignedDocumentReady.useCase';
import { ExternalSignedDocumentReadyEmailUseCase } from '../../../../email/emails/externalSignedDocumentReady.useCase';
import { SignedDocumentGeneratedPublisherParams } from './signedDocumentGenerated.publisher';

/**
 * Consumer for signed-document.generated events
 * Sends notification emails to all signers when the signed document is ready
 */
@Injectable()
export class SignedDocumentGeneratedConsumer {
  private readonly logger = new Logger(SignedDocumentGeneratedConsumer.name);

  constructor(
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    private readonly internalSignedDocumentReadyEmailUseCase: InternalSignedDocumentReadyEmailUseCase,
    private readonly externalSignedDocumentReadyEmailUseCase: ExternalSignedDocumentReadyEmailUseCase,
    private readonly configService: ConfigService,
  ) {}

  @DoceraSubscribe({
    exchange: SIGNATURE_EXCHANGE,
    routingKey: 'signed-document.generated',
    queue: 'signed-document-generated',
  })
  public async handleSignedDocumentGenerated(
    event: SignedDocumentGeneratedPublisherParams,
  ): Promise<void> {
    this.logger.log(
      `Received signed-document.generated event for request ${event.signatureRequestId}`,
    );

    try {
      const frontendUrl =
        this.configService.get<string>('FRONTEND_URL') ||
        'http://localhost:3000';

      // Fetch organization name
      const organization = await this.organizationModel.findByPk(
        event.organizationId,
      );
      const organizationName = organization?.name || event.documentName;

      // Send email to each signer
      for (const signerData of event.signers) {
        try {
          const signer = await this.signerModel.findByPk(signerData.id);

          if (!signer) {
            this.logger.error(`Signer ${signerData.id} not found`);
            continue;
          }

          if (signerData.isExternal) {
            // External user: send email with download link that requires code verification
            const downloadLink = `${frontendUrl}/download/${signer.accessToken}`;

            await this.externalSignedDocumentReadyEmailUseCase.execute({
              to: signerData.email,
              subject: `Documento assinado pronto para download - ${event.documentName}`,
              data: {
                signerName: signerData.name,
                documentName: event.documentName,
                organizationName,
                downloadLink,
              },
            });

            this.logger.debug(
              `Sent external signed document ready email to ${signerData.email}`,
            );
          } else {
            // Internal user: send email with platform link
            const platformLink = `${frontendUrl}/dashboard/${event.organizationId}/documents?itemId=${event.documentId}&itemType=document`;

            await this.internalSignedDocumentReadyEmailUseCase.execute({
              to: signerData.email,
              subject: `Documento assinado pronto - ${event.documentName}`,
              data: {
                signerName: signerData.name,
                documentName: event.documentName,
                organizationName,
                platformLink,
              },
            });

            this.logger.debug(
              `Sent internal signed document ready email to ${signerData.email}`,
            );
          }
        } catch (error) {
          this.logger.error(
            `Failed to send email to signer ${signerData.id}: ${error.message}`,
            error.stack,
          );
          // Continue with other signers even if one fails
        }
      }

      this.logger.debug(
        `Successfully processed signed-document.generated event for request ${event.signatureRequestId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to process signed-document.generated event: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
