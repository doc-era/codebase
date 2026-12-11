import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { startOfDay, endOfDay } from 'date-fns';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import {
  SignatureFlowType,
  SignatureRequest,
  SignatureRequestStatus,
} from '../../../../../database/models/signature-request.model';
import { SignatureReminderSent } from '../../../../../database/models/signature-reminder-sent.model';
import Document from '../../../../../database/models/document.model';
import Organization from '../../../../../database/models/organization.model';
import User from '../../../../../database/models/user.model';
import { ConfigService } from '@nestjs/config';
import { SignerStatus } from '../../../../../database/models/signature-request-signer.model';
import { SignatureReminderEmailUseCase } from '../../../../email/emails/signatureReminder.useCase';
import { resolveSignerLink } from '../services/signer-link';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { localeForSignerEmail } from '../services/signer-locale';

@Injectable()
export class SendSignatureRemindersTask {
  private readonly logger = new Logger(SendSignatureRemindersTask.name);

  constructor(
    @InjectModel(SignatureRequestSigner)
    private readonly signatureRequestSignerModel: typeof SignatureRequestSigner,
    @InjectModel(SignatureRequest)
    private readonly signatureRequestModel: typeof SignatureRequest,
    @InjectModel(SignatureReminderSent)
    private readonly signatureReminderSentModel: typeof SignatureReminderSent,
    @InjectModel(Document)
    private readonly documentModel: typeof Document,
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    private readonly configService: ConfigService,
    private readonly signatureReminderEmailUseCase: SignatureReminderEmailUseCase,
    private readonly i18n: I18nService,
  ) {}

  async handleCron() {
    this.logger.log('Starting signature reminders task');

    const today = startOfDay(new Date());
    const endOfToday = endOfDay(new Date());

    try {
      // Find all pending signers with active signature requests
      const pendingSigners = await this.signatureRequestSignerModel.findAll({
        where: {
          status: SignerStatus.PENDING,
        },
        include: [
          {
            model: SignatureRequest,
            as: 'signatureRequest',
            required: true,
            where: {
              status: {
                [Op.notIn]: [
                  SignatureRequestStatus.CANCELLED,
                  SignatureRequestStatus.EXPIRED,
                ],
              },
              [Op.or]: [
                { expiresAt: null },
                { expiresAt: { [Op.gt]: new Date() } },
              ],
            },
            include: [
              {
                model: Document,
                as: 'document',
                required: true,
                include: [
                  {
                    model: Organization,
                    as: 'organization',
                    required: true,
                    // Deactivated organizations get no reminders
                    where: { isActive: true },
                    attributes: ['id', 'name'],
                  },
                ],
              },
              {
                model: User,
                as: 'requestedBy',
                required: false,
                attributes: ['id', 'email', 'firstName', 'lastName'],
              },
            ],
          },
        ],
      });

      this.logger.debug(`Found ${pendingSigners.length} pending signers`);

      // Signers already reminded today, in one query
      const remindedToday = pendingSigners.length
        ? await this.signatureReminderSentModel.findAll({
            where: {
              signatureRequestSignerId: {
                [Op.in]: pendingSigners.map((s) => s.id),
              },
              sentAt: {
                [Op.gte]: today,
                [Op.lte]: endOfToday,
              },
            },
            attributes: ['signatureRequestSignerId'],
          })
        : [];
      const alreadyReminded = new Set(
        remindedToday.map((r) => r.signatureRequestSignerId),
      );
      const currentTurnBySequentialRequest =
        await this.currentTurnBySequentialRequest(pendingSigners);

      let totalSent = 0;
      let totalSkipped = 0;
      let totalFailed = 0;

      // Process each pending signer
      for (const signer of pendingSigners) {
        try {
          const signatureRequest = signer.signatureRequest;

          if (!signatureRequest) {
            this.logger.warn(
              `Signature request not found for signer ${signer.id}`,
            );
            continue;
          }

          if (
            signatureRequest.flowType === SignatureFlowType.SEQUENTIAL &&
            signer.order !==
              currentTurnBySequentialRequest.get(signatureRequest.id)
          ) {
            // Not their turn yet (or an earlier signer declined): signing
            // would be refused, and they were never invited.
            totalSkipped++;
            continue;
          }

          if (alreadyReminded.has(signer.id)) {
            totalSkipped++;
            this.logger.debug(
              `Skipped reminder for signer ${signer.id} (already sent today)`,
            );
            continue;
          }

          // Send reminder email
          await this.sendReminderEmail(signer, signatureRequest);

          // Record that reminder was sent
          await this.signatureReminderSentModel.create({
            signatureRequestSignerId: signer.id,
            sentAt: new Date(),
          });

          totalSent++;
          this.logger.debug(`Sent reminder to signer ${signer.id}`);
        } catch (error) {
          this.logger.error(
            `Error processing signer ${signer.id}: ${error.message}`,
            error.stack,
          );
          totalFailed++;
        }
      }

      this.logger.log(
        `Signature reminders task completed: ${totalSent} sent, ${totalSkipped} skipped, ${totalFailed} failed`,
      );
    } catch (error) {
      this.logger.error(
        `Error in signature reminders task: ${error.message}`,
        error.stack,
      );
      throw error;
    }
  }

  /**
   * In a sequential flow only the lowest-order signer who has not signed may
   * sign (see AuthenticateAndSignUseCase.canSignerSignNow). Returns that
   * order per sequential request; a declined signer blocks everyone after.
   */
  private async currentTurnBySequentialRequest(
    pendingSigners: SignatureRequestSigner[],
  ): Promise<Map<string, number>> {
    const sequentialRequestIds = [
      ...new Set(
        pendingSigners
          .filter(
            (s) =>
              s.signatureRequest?.flowType === SignatureFlowType.SEQUENTIAL,
          )
          .map((s) => s.signatureRequestId),
      ),
    ];
    if (sequentialRequestIds.length === 0) return new Map();

    const notSigned = await this.signatureRequestSignerModel.findAll({
      where: {
        signatureRequestId: { [Op.in]: sequentialRequestIds },
        status: { [Op.ne]: SignerStatus.SIGNED },
      },
      attributes: ['signatureRequestId', 'order'],
    });

    const turn = new Map<string, number>();
    for (const { signatureRequestId, order } of notSigned) {
      const current = turn.get(signatureRequestId);
      if (current === undefined || order < current) {
        turn.set(signatureRequestId, order);
      }
    }
    return turn;
  }

  private async sendReminderEmail(
    signer: SignatureRequestSigner,
    signatureRequest: SignatureRequest,
  ): Promise<void> {
    const frontendUrl = this.configService.getOrThrow<string>('FRONTEND_URL');
    const document = signatureRequest.document;
    const organization = document.organization;
    const requestedBy = signatureRequest.requestedBy;

    // Build signer name
    const signerName = signer.name || signer.email;

    // Build requester name
    const requesterName = requestedBy
      ? [requestedBy.firstName, requestedBy.lastName]
          .filter(Boolean)
          .join(' ') || requestedBy.email
      : 'Sistema';

    // Build organization name
    const organizationName = organization?.name || 'Organização';

    // Build sign link based on whether signer is external or internal
    let signLink: string;
    if (signer.isExternal && signer.accessToken) {
      signLink = await resolveSignerLink(
        signer,
        'sign',
        undefined,
        frontendUrl,
      );
    } else {
      signLink = `${frontendUrl}/dashboard/${signatureRequest.organizationId}/documents?itemId=${signatureRequest.documentId}&itemType=document`;
    }

    // Resolved at send time: a language picked since the request was created
    // applies to the next reminder
    const locale = await localeForSignerEmail(this.i18n, signer);
    const subject = this.i18n.t(
      locale,
      'emails.signing.signatureReminder.subject',
      { documentName: document.name },
    );

    await this.signatureReminderEmailUseCase.execute({
      to: signer.email,
      subject,
      locale,
      data: {
        signerName,
        requesterName,
        organizationName,
        documentName: document.name,
        message: signatureRequest.message || undefined,
        signLink,
      },
    });
  }
}
