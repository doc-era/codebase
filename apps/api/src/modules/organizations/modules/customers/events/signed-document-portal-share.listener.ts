import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { IUseCase } from '../../../../../shared/useCases/use_case.interface';
import { DoceraSubscribe } from '../../../../events/docera-subscribe.decorator';
import { SIGNATURE_EXCHANGE } from '../../../../events/exchanges';
import Customer from '../../../../../database/models/customer.model';
import CustomerDocument from '../../../../../database/models/customer-document.model';
import OrganizationMember from '../../../../../database/models/organization-member.model';
import {
  SignatureRequest,
  SignatureRequestStatus,
} from '../../../../../database/models/signature-request.model';
import {
  SignatureRequestSigner,
  SignerStatus,
} from '../../../../../database/models/signature-request-signer.model';
import SignedDocumentVersion from '../../../../../database/models/signed-document-version.model';
import { AuditAction } from '../../../../../database/enums/audit-action.enum';
import { AuditResourceType } from '../../../../../database/enums/audit-resource-type.enum';
import { AuditService } from '../../../../audit/audit.service';
import { SystemActor } from '../../../../audit/audit-text';
import { SignedDocumentGeneratedPublisherParams } from '../../document-signer/events/signedDocumentGenerated.publisher';

/**
 * Listener for signed-document.generated.
 *
 * When a signature request completes, shares the signed copy with each client
 * who signed it (signer tied to a customer of the organization): the portal
 * link is created or updated, pinned to the version that was signed, with
 * `portalSignedVersionId` set so the portal serves the signed file.
 * Idempotent (upsert on customer + document), so redelivery is harmless.
 *
 * Rules: completion re-shares even if a member unshared the document earlier
 * (adding the client as a signer is the member's decision), and the signed
 * version replaces a newer pinned version by design. A failure for one client
 * does not stop the others; after the loop the handler throws so the message
 * is retried (and dead-lettered if it keeps failing). Each share is audited
 * (system SHARE on the customer), once: a redelivery that finds the link
 * already showing this signed version logs nothing.
 */
@Injectable()
export class SignedDocumentPortalShareListener
  implements IUseCase<SignedDocumentGeneratedPublisherParams, void>
{
  private readonly logger = new Logger(SignedDocumentPortalShareListener.name);

  constructor(
    private readonly sequelize: Sequelize,
    @InjectModel(SignatureRequest)
    private readonly requestModel: typeof SignatureRequest,
    @InjectModel(SignatureRequestSigner)
    private readonly signerModel: typeof SignatureRequestSigner,
    @InjectModel(Customer)
    private readonly customerModel: typeof Customer,
    @InjectModel(CustomerDocument)
    private readonly customerDocumentModel: typeof CustomerDocument,
    @InjectModel(SignedDocumentVersion)
    private readonly signedVersionModel: typeof SignedDocumentVersion,
    @InjectModel(OrganizationMember)
    private readonly memberModel: typeof OrganizationMember,
    private readonly auditService: AuditService,
  ) {}

  @DoceraSubscribe({
    exchange: SIGNATURE_EXCHANGE,
    routingKey: 'signed-document.generated',
    queue: 'signed-document-portal-share',
  })
  public async execute(
    event: SignedDocumentGeneratedPublisherParams,
  ): Promise<void> {
    const request = await this.requestModel.findOne({
      where: {
        id: event.signatureRequestId,
        organizationId: event.organizationId,
      },
    });
    if (!request || request.status !== SignatureRequestStatus.COMPLETED) {
      return;
    }

    const signedVersion = await this.signedVersionModel.findOne({
      where: {
        id: event.signedDocumentVersionId,
        signatureRequestId: request.id,
        documentId: request.documentId,
      },
      attributes: ['id'],
    });
    if (!signedVersion) {
      this.logger.warn(
        `Signed version ${event.signedDocumentVersionId} does not belong to request ${request.id}; not shared with the portal`,
      );
      return;
    }

    const signers = await this.signerModel.findAll({
      where: {
        signatureRequestId: request.id,
        status: SignerStatus.SIGNED,
      },
      attributes: ['customerId'],
    });
    const customerIds = [
      ...new Set(
        signers.map((s) => s.customerId).filter((id): id is string => !!id),
      ),
    ];
    if (customerIds.length === 0) return;

    const member = await this.memberModel.findOne({
      where: {
        userId: request.requestedByUserId,
        organizationId: request.organizationId,
      },
      attributes: ['id'],
    });
    if (!member) {
      this.logger.warn(
        `Request ${request.id}: requester has no member in the organization; signed copy not shared with the portal`,
      );
      return;
    }

    // Never trust the signer's customer id to belong to the organization
    const customers = await this.customerModel.findAll({
      where: { id: customerIds, organizationId: request.organizationId },
      attributes: ['id'],
    });

    const now = new Date();
    const failures: string[] = [];
    for (const customer of customers) {
      try {
        await this.sequelize.transaction(async (transaction) => {
          const fields = {
            visibleInPortal: true,
            portalVersionId: request.documentVersionId,
            portalSignedVersionId: event.signedDocumentVersionId,
            sharedAt: now,
            sharedByMemberId: member.id,
          };
          const link = await this.customerDocumentModel.findOne({
            where: { customerId: customer.id, documentId: request.documentId },
            transaction,
            lock: transaction.LOCK.UPDATE,
          });
          const alreadyShared =
            !!link?.visibleInPortal &&
            link.portalSignedVersionId === event.signedDocumentVersionId;
          if (link) {
            await link.update(fields, { transaction });
          } else {
            await this.customerDocumentModel.create(
              {
                customerId: customer.id,
                documentId: request.documentId,
                linkedByMemberId: member.id,
                ...fields,
              },
              { transaction },
            );
          }
          if (alreadyShared) return;
          await this.auditService.log(
            {
              organizationId: request.organizationId,
              action: AuditAction.SHARE,
              resourceType: AuditResourceType.CUSTOMER,
              resourceId: customer.id,
              actor: {
                type: 'system',
                name: SystemActor.PORTAL_SIGNED_SHARE,
              },
              isSystemAction: true,
              metadata: {
                details: {
                  portalShare: 'signed-copy',
                  documentId: request.documentId,
                  signatureRequestId: request.id,
                  signedVersionId: event.signedDocumentVersionId,
                },
              },
            },
            transaction,
          );
        });
      } catch (error) {
        const message = `customer ${customer.id}: ${(error as Error).message}`;
        this.logger.error(
          `Failed to share signed copy of request ${request.id} with ${message}`,
        );
        failures.push(message);
      }
    }
    if (failures.length > 0) {
      throw new Error(
        `Signed copy of request ${request.id} not shared with ${failures.length} client(s): ${failures.join('; ')}`,
      );
    }
  }
}
