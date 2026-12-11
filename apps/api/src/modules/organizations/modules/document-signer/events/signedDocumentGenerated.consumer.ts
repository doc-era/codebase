import { Injectable, Logger } from '@nestjs/common';
import { DoceraSubscribe } from '../../../../events/docera-subscribe.decorator';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { SIGNATURE_EXCHANGE } from '../../../../events/exchanges';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import Organization from '../../../../../database/models/organization.model';
import { InternalSignedDocumentReadyEmailUseCase } from '../../../../email/emails/internalSignedDocumentReady.useCase';
import { ExternalSignedDocumentReadyEmailUseCase } from '../../../../email/emails/externalSignedDocumentReady.useCase';
import { SignedDocumentGeneratedPublisherParams } from './signedDocumentGenerated.publisher';
import { resolveSignerLink } from '../services/signer-link';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { localeForSignerEmail } from '../services/signer-locale';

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
    private readonly i18n: I18nService,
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
          const signer = await this.signerModel.findOne({
            where: {
              id: signerData.id,
              signatureRequestId: event.signatureRequestId,
            },
          });

          if (!signer) {
            this.logger.error(`Signer ${signerData.id} not found`);
            continue;
          }

          // At-least-once delivery: claim this (signer, signed version) pair
          // before emailing, so a redelivered event sends nothing.
          if (
            !(await this.claimNotification(
              signer.id,
              event.signedDocumentVersionId,
            ))
          ) {
            this.logger.debug(
              `Signer ${signer.id} was already notified about signed version ${event.signedDocumentVersionId}`,
            );
            continue;
          }

          const locale = await localeForSignerEmail(this.i18n, signer);

          if (signerData.isExternal) {
            // External user: send email with download link that requires code verification
            const downloadLink = await resolveSignerLink(
              signer,
              'download',
              undefined,
              frontendUrl,
            );

            await this.externalSignedDocumentReadyEmailUseCase.execute({
              to: signerData.email,
              subject: this.i18n.t(
                locale,
                'emails.signing.externalSignedDocumentReady.subject',
                { documentName: event.documentName },
              ),
              locale,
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
              subject: this.i18n.t(
                locale,
                'emails.signing.internalSignedDocumentReady.subject',
                { documentName: event.documentName },
              ),
              locale,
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
          // Release the claim so a replay of the message can try again
          await this.releaseNotification(
            signerData.id,
            event.signedDocumentVersionId,
          ).catch(() => undefined);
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

  /** True if this call marked the signer as notified about `versionId`. */
  private async claimNotification(
    signerId: string,
    versionId: string,
  ): Promise<boolean> {
    const [claimed] = await this.signerModel.update(
      { signedDocumentNotifiedVersionId: versionId },
      {
        where: {
          id: signerId,
          [Op.or]: [
            { signedDocumentNotifiedVersionId: null },
            { signedDocumentNotifiedVersionId: { [Op.ne]: versionId } },
          ],
        },
      },
    );
    return claimed === 1;
  }

  private async releaseNotification(signerId: string, versionId: string) {
    await this.signerModel.update(
      { signedDocumentNotifiedVersionId: null },
      { where: { id: signerId, signedDocumentNotifiedVersionId: versionId } },
    );
  }
}
