import { Injectable, Logger } from '@nestjs/common';
import { DoceraSubscribe } from '../../../../events/docera-subscribe.decorator';
import { InjectModel } from '@nestjs/sequelize';
import { SIGNATURE_EXCHANGE } from '../../../../events/exchanges';
import { DocumentSignedPublisherParams } from './documentSigned.publisher';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { SignatureRequest } from '../../../../../database/models/signature-request.model';
import { Document } from '../../../../../database/models/document.model';
import Organization from '../../../../../database/models/organization.model';
import User from '../../../../../database/models/user.model';
import { SignatureInvitationEmailUseCase } from '../../../../email/emails/signatureInvitation.useCase';
import { InternalSignatureInvitationEmailUseCase } from '../../../../email/emails/internalSignatureInvitation.useCase';
import { ConfigService } from '@nestjs/config';
import { OPEN_REQUEST_STATUSES } from './signatureRequestCreated.consumer';
import { resolveSignerLink } from '../services/signer-link';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { localeForSignerEmail } from '../services/signer-locale';

/**
 * Consumer for document.signed events
 * For sequential flows, notifies the next signer in line after a document is signed
 */
@Injectable()
export class DocumentSignedConsumer {
  private readonly logger = new Logger(DocumentSignedConsumer.name);

  constructor(
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    @InjectModel(SignatureRequest)
    private readonly signatureRequestModel: typeof SignatureRequest,
    private readonly signatureInvitationEmailUseCase: SignatureInvitationEmailUseCase,
    private readonly internalSignatureInvitationEmailUseCase: InternalSignatureInvitationEmailUseCase,
    private readonly configService: ConfigService,
    private readonly i18n: I18nService,
  ) {}

  @DoceraSubscribe({
    exchange: SIGNATURE_EXCHANGE,
    routingKey: 'document.signed',
    queue: 'document-signed-next-signer',
  })
  public async handleDocumentSigned(
    event: DocumentSignedPublisherParams,
  ): Promise<void> {
    this.logger.log(
      `Received document.signed event for signature request ${event.signatureRequestId}, signer ${event.signerId}`,
    );

    try {
      // 1. Fetch signature request with relations
      const signatureRequest = await this.signatureRequestModel.findByPk(
        event.signatureRequestId,
        {
          include: [
            {
              model: Document,
              as: 'document',
            },
            {
              model: User,
              as: 'requestedBy',
            },
            {
              model: Organization,
              as: 'organization',
            },
          ],
        },
      );

      if (!signatureRequest) {
        this.logger.error(
          `Signature request ${event.signatureRequestId} not found`,
        );
        return;
      }

      // 2. Check if flowType is SEQUENTIAL
      if (signatureRequest.flowType !== 'sequential') {
        this.logger.debug(
          `Signature request ${event.signatureRequestId} is not sequential (flowType: ${signatureRequest.flowType}). Skipping next signer notification.`,
        );
        return;
      }

      if (!OPEN_REQUEST_STATUSES.includes(signatureRequest.status)) {
        this.logger.debug(
          `Signature request ${event.signatureRequestId} is ${signatureRequest.status}. Skipping next signer notification.`,
        );
        return;
      }

      // 3. Find current signer to get their order
      const currentSigner = await this.signerModel.findByPk(event.signerId);

      if (!currentSigner) {
        this.logger.error(`Current signer ${event.signerId} not found`);
        return;
      }

      const currentOrder = currentSigner.order;
      const nextOrder = currentOrder + 1;

      this.logger.debug(
        `Current signer order: ${currentOrder}, looking for next signer with order: ${nextOrder}`,
      );

      // 4. Find next signer with order = current + 1 and status PENDING
      const nextSigner = await this.signerModel.findOne({
        where: {
          signatureRequestId: event.signatureRequestId,
          order: nextOrder,
          status: 'pending',
        },
      });

      if (!nextSigner) {
        this.logger.debug(
          `No pending signer found with order ${nextOrder}. All signers may have completed.`,
        );
        return;
      }

      // At-least-once delivery: a redelivered event must not invite the
      // next signer twice.
      if (nextSigner.notifiedAt) {
        this.logger.debug(
          `Next signer ${nextSigner.id} was already notified. Skipping.`,
        );
        return;
      }

      this.logger.debug(
        `Found next signer: ${nextSigner.name} (${nextSigner.email}), order: ${nextSigner.order}`,
      );

      // 5. Send email to next signer
      const frontendUrl =
        this.configService.get<string>('FRONTEND_URL') ||
        'http://localhost:3000';

      const requesterName = [
        signatureRequest.requestedBy.firstName,
        signatureRequest.requestedBy.lastName,
      ]
        .filter(Boolean)
        .join(' ');

      const organizationName =
        signatureRequest.organization?.name || signatureRequest.document.name;

      // Resolved now, not when the request was created
      const locale = await localeForSignerEmail(this.i18n, nextSigner);
      const subject = this.i18n.t(
        locale,
        nextSigner.isExternal
          ? 'emails.signing.signatureInvitation.subject'
          : 'emails.signing.internalSignatureInvitation.subject',
        { documentName: signatureRequest.document.name },
      );

      if (nextSigner.isExternal) {
        // External user: send public signing link with code verification
        const signLink = await resolveSignerLink(
          nextSigner,
          'sign',
          undefined,
          frontendUrl,
        );

        await this.signatureInvitationEmailUseCase.execute({
          to: nextSigner.email,
          subject,
          locale,
          data: {
            signerName: nextSigner.name,
            requesterName,
            organizationName,
            documentName: signatureRequest.document.name,
            message: signatureRequest.message || undefined,
            signLink,
          },
        });

        this.logger.debug(
          `Sent external signature invitation email to ${nextSigner.email}`,
        );
      } else {
        // Internal user: send platform link to document page
        const platformLink = `${frontendUrl}/dashboard/${signatureRequest.organizationId}/documents?itemId=${signatureRequest.documentId}&itemType=document`;

        await this.internalSignatureInvitationEmailUseCase.execute({
          to: nextSigner.email,
          subject,
          locale,
          data: {
            signerName: nextSigner.name,
            requesterName,
            organizationName,
            documentName: signatureRequest.document.name,
            message: signatureRequest.message || undefined,
            platformLink,
          },
        });

        this.logger.debug(
          `Sent internal signature invitation email to ${nextSigner.email}`,
        );
      }

      // 6. Update notifiedAt timestamp
      await nextSigner.update({
        notifiedAt: new Date(),
      });

      this.logger.debug(
        `Successfully notified next signer ${nextSigner.name} (order: ${nextOrder})`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to process document.signed event: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
