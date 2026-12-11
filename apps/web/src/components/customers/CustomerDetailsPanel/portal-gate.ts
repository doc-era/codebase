import type { MessageKey } from "@doc-era/i18n";
import type { PortalAccessStatus } from "@/hooks/api/customers/use-customer-portal-access.query";

/**
 * Why the client cannot receive tasks or requests yet (null when they can).
 * `checkFailed` is true when the access lookup itself failed.
 */
export function portalGateReasonKey(
  access: { status: PortalAccessStatus } | undefined,
  checkFailed: boolean
): MessageKey | null {
  if (checkFailed) return "customers.portalGate.checkFailed";
  if (!access || access.status === "active") return null;
  if (access.status === "invited") return "customers.portalGate.invited";
  if (access.status === "disabled") return "customers.portalGate.disabled";
  return "customers.portalGate.none";
}
