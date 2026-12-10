import CustomerAccount from '../../../../../../database/models/customer-account.model';
import { buildPortalUrl } from '../../../../../portal/portal-url';

export type PortalAccessResponse = {
  status: 'not_invited' | 'invited' | 'active' | 'disabled';
  email: string | null;
  invitedAt: string | null;
  activatedAt: string | null;
  lastLoginAt: string | null;
  representativeName: string | null;
  portalUrl: string;
};

export function toPortalAccessResponse(
  account: CustomerAccount | null,
  organizationSlug: string,
): PortalAccessResponse {
  return {
    status: account?.status ?? 'not_invited',
    email: account?.email ?? null,
    invitedAt: account?.invitedAt?.toISOString() ?? null,
    activatedAt: account?.activatedAt?.toISOString() ?? null,
    lastLoginAt: account?.lastLoginAt?.toISOString() ?? null,
    representativeName: account?.representativeName ?? null,
    portalUrl: buildPortalUrl(organizationSlug),
  };
}
