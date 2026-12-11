import { Injectable, Logger } from '@nestjs/common';
import { DoceraSubscribe } from '../../../../events/docera-subscribe.decorator';
import { InjectModel } from '@nestjs/sequelize';
import { SIGNATURE_EXCHANGE } from '../../../../events/exchanges';
import { SignatureRequestCreatedPublisherParams } from './signatureRequestCreated.publisher';
import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../../../database/models/signature-request-signer.model';
import { SignatureInvitationEmailUseCase } from '../../../../email/emails/signatureInvitation.useCase';
import { InternalSignatureInvitationEmailUseCase } from '../../../../email/emails/internalSignatureInvitation.useCase';
import {
  SignatureRequest,
  SignatureRequestStatus,
} from '../../../../../database/models/signature-request.model';
import { Document } from '../../../../../database/models/document.model';
import Organization from '../../../../../database/models/organization.model';
import User from '../../../../../database/models/user.model';
import { ConfigService } from '@nestjs/config';
import { resolveSignerLink } from '../services/signer-link';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { localeForSignerEmail } from '../services/signer-locale';

/** Requests whose signers may still be invited / notified. */
export const OPEN_REQUEST_STATUSES: SignatureRequestStatus[] = [
  SignatureRequestStatus.PENDING,
  SignatureRequestStatus.IN_PROGRESS,
];

/**
 * Consumer for signature-request.created events
 * Sends email invitations to signers
 * - External users: receive public signing link with code verification
 * - Internal users: receive platform link to access document
 */
@Injectable()
export class SignatureRequestCreatedConsumer {
  private readonly logger = new Logger(SignatureRequestCreatedConsumer.name);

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
    routingKey: 'signature-request.created',
    queue: 'signature-request-created',
  })
  public async handleSignatureRequestCreated(
    event: SignatureRequestCreatedPublisherParams,
  ): Promise<void> {
    this.logger.log(
      `Received signature-request.created event for request ${event.signatureRequestId}`,
    );

    try {
      // Fetch signature request with relations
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

      if (!OPEN_REQUEST_STATUSES.includes(signatureRequest.status)) {
        this.logger.warn(
          `Signature request ${event.signatureRequestId} is ${signatureRequest.status}; not sending invitations`,
        );
        return;
      }

      const frontendUrl =
        this.configService.get<string>('FRONTEND_URL') ||
        'http://localhost:3000';

      // Filter signers based on flowType
      let signersToNotify = event.signers;

      if (event.flowType === 'sequential') {
        // For sequential flow, send email only to the first signer (order = 0)
        signersToNotify = event.signers.filter((s) => s.order === 0);
        this.logger.debug(
          `Sequential flow: notifying only first signer (order=0) - ${signersToNotify.length} signer(s)`,
        );
      } else {
        this.logger.debug(
          `Parallel flow: notifying all signers - ${signersToNotify.length} signer(s)`,
        );
      }

      // Send email to each signer (filtered based on flow type)
      for (const signerData of signersToNotify) {
        try {
          const signer = await this.signerModel.findByPk(signerData.id);

          if (!signer) {
            this.logger.error(`Signer ${signerData.id} not found`);
            continue;
          }

          // At-least-once delivery: a redelivered message must not invite
          // the same signer again, nor someone who already signed/declined.
          if (signer.notifiedAt || signer.status !== SignerStatus.PENDING) {
            this.logger.debug(
              `Signer ${signer.id} already notified or no longer pending; skipping`,
            );
            continue;
          }

          const requesterName = [
            signatureRequest.requestedBy.firstName,
            signatureRequest.requestedBy.lastName,
          ]
            .filter(Boolean)
            .join(' ');

          const organizationName =
            signatureRequest.organization?.name ||
            signatureRequest.document.name;

          // Resolved now, not when the request was created
          const locale = await localeForSignerEmail(this.i18n, signer);
          const subject = this.i18n.t(
            locale,
            signerData.isExternal
              ? 'emails.signing.signatureInvitation.subject'
              : 'emails.signing.internalSignatureInvitation.subject',
            { documentName: signatureRequest.document.name },
          );

          if (signerData.isExternal) {
            // External user: send public signing link with code verification
            const signLink = await resolveSignerLink(
              signer,
              'sign',
              undefined,
              frontendUrl,
            );

            await this.signatureInvitationEmailUseCase.execute({
              to: signerData.email,
              subject,
              locale,
              data: {
                signerName: signerData.name,
                requesterName,
                organizationName,
                documentName: signatureRequest.document.name,
                message: signatureRequest.message || undefined,
                signLink,
              },
            });

            this.logger.debug(
              `Sent external signature invitation email to ${signerData.email}`,
            );
          } else {
            // Internal user: send platform link to document page
            const platformLink = `${frontendUrl}/dashboard/${signatureRequest.organizationId}/documents?itemId=${signatureRequest.documentId}&itemType=document`;

            await this.internalSignatureInvitationEmailUseCase.execute({
              to: signerData.email,
              subject,
              locale,
              data: {
                signerName: signerData.name,
                requesterName,
                organizationName,
                documentName: signatureRequest.document.name,
                message: signatureRequest.message || undefined,
                platformLink,
              },
            });

            this.logger.debug(
              `Sent internal signature invitation email to ${signerData.email}`,
            );
          }

          // Update notifiedAt timestamp
          await signer.update({
            notifiedAt: new Date(),
          });
        } catch (error) {
          console.error(error);
          this.logger.error(
            `Failed to send email to signer ${signerData.id}: ${error.message}`,
            error.stack,
          );
          // Continue with other signers even if one fails
        }
      }

      this.logger.debug(
        `Successfully processed signature-request.created event for request ${event.signatureRequestId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to process signature-request.created event: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }
}
