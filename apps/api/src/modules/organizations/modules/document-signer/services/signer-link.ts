import { Logger } from '@nestjs/common';
import { Transaction } from 'sequelize';
import { SignatureRequestSigner } from '../../../../../database/models/signature-request-signer.model';
import { SignatureRequest } from '../../../../../database/models/signature-request.model';
import Organization from '../../../../../database/models/organization.model';
import Customer from '../../../../../database/models/customer.model';
import CustomerAccount from '../../../../../database/models/customer-account.model';
import CustomerSettings from '../../../../../database/models/customer-settings.model';
import { buildPortalUrl } from '../../../../portal/portal-url';

const logger = new Logger('SignerLink');

export type SignerLinkKind = 'sign' | 'download';

/**
 * Where a signer should be sent from an email: the client portal when the
 * signer is a client with an active portal account whose email is the
 * signer's (case and surrounding spaces ignored; the organization must have
 * the portal enabled), otherwise the public token link. A signer emailed at
 * another address keeps the token link: the portal would only reach the
 * account holder.
 */
export async function resolveSignerLink(
  signer: SignatureRequestSigner,
  kind: SignerLinkKind,
  transaction?: Transaction,
  frontendUrl: string = process.env.FRONTEND_URL || 'http://localhost:3000',
): Promise<string> {
  const tokenLink = `${frontendUrl}/${kind === 'sign' ? 'sign' : 'download'}/${signer.accessToken}`;
  if (!signer.customerId) return tokenLink;

  const request = await SignatureRequest.findByPk(signer.signatureRequestId, {
    attributes: ['id', 'organizationId'],
    transaction,
  });
  if (!request) return tokenLink;
  const organizationId = request.organizationId;

  const [customer, account, settings, organization] = await Promise.all([
    Customer.findOne({
      where: { id: signer.customerId, organizationId, isActive: true },
      attributes: ['id'],
      transaction,
    }),
    CustomerAccount.findOne({
      where: {
        customerId: signer.customerId,
        organizationId,
        status: 'active',
      },
      attributes: ['id', 'email'],
      transaction,
    }),
    CustomerSettings.findOne({
      where: { organizationId },
      attributes: ['portalEnabled'],
      transaction,
    }),
    Organization.findByPk(organizationId, {
      attributes: ['id', 'slug'],
      transaction,
    }),
  ]);

  if (
    !customer ||
    !account ||
    normalizeEmail(account.email) !== normalizeEmail(signer.email) ||
    !settings?.portalEnabled ||
    !organization?.slug
  ) {
    return tokenLink;
  }

  try {
    return buildPortalUrl(
      organization.slug,
      kind === 'sign' ? '/assinaturas' : '/documentos',
    );
  } catch (error) {
    logger.warn(
      `Portal URL unavailable (${(error as Error).message}); using the token link for signer ${signer.id}`,
    );
    return tokenLink;
  }
}

const normalizeEmail = (email: string | null | undefined) =>
  (email ?? '').trim().toLowerCase();
