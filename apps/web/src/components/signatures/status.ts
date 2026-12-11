import type { MessageKey } from "@doc-era/i18n";
import type { BadgeTone } from "@/components/de";
import type { Translate } from "@/i18n/translate";
import { SignatureFlowType, SignatureRequestStatus, SignerStatus } from "@/types/signature";

/**
 * The one place that maps signature request, signer and flow statuses to
 * catalog keys and badge tones. Every screen uses the same wording for a status.
 * Keys stay literal so the unused-key check sees them.
 */
export const REQUEST_STATUS_LABEL: Record<SignatureRequestStatus, MessageKey> = {
  [SignatureRequestStatus.PENDING]: "signing.sender.status.request.pending",
  [SignatureRequestStatus.IN_PROGRESS]: "signing.sender.status.request.inProgress",
  [SignatureRequestStatus.COMPLETED]: "signing.sender.status.request.completed",
  [SignatureRequestStatus.CANCELLED]: "signing.sender.status.request.cancelled",
  [SignatureRequestStatus.EXPIRED]: "signing.sender.status.request.expired",
};

export const REQUEST_STATUS_TONE: Record<SignatureRequestStatus, BadgeTone> = {
  [SignatureRequestStatus.PENDING]: "warning",
  [SignatureRequestStatus.IN_PROGRESS]: "info",
  [SignatureRequestStatus.COMPLETED]: "success",
  [SignatureRequestStatus.CANCELLED]: "neutral",
  [SignatureRequestStatus.EXPIRED]: "danger",
};

export const SIGNER_STATUS_LABEL: Record<SignerStatus, MessageKey> = {
  [SignerStatus.PENDING]: "signing.sender.status.signer.pending",
  [SignerStatus.SIGNED]: "signing.sender.status.signer.signed",
  [SignerStatus.DECLINED]: "signing.sender.status.signer.declined",
};

export const FLOW_TYPE_LABEL: Record<SignatureFlowType, MessageKey> = {
  [SignatureFlowType.SEQUENTIAL]: "signing.sender.status.flow.sequential",
  [SignatureFlowType.PARALLEL]: "signing.sender.status.flow.parallel",
};

export const FLOW_TYPE_INLINE: Record<SignatureFlowType, MessageKey> = {
  [SignatureFlowType.SEQUENTIAL]: "signing.sender.status.flowInline.sequential",
  [SignatureFlowType.PARALLEL]: "signing.sender.status.flowInline.parallel",
};

function isRequestStatus(status: string): status is SignatureRequestStatus {
  return status in REQUEST_STATUS_LABEL;
}

/** Label and tone for a request or batch status coming from the API (unknown values show as-is). */
export function statusOf(status: string, t: Translate): { label: string; tone: BadgeTone } {
  if (!isRequestStatus(status)) return { label: status, tone: "neutral" };
  return { label: t(REQUEST_STATUS_LABEL[status]), tone: REQUEST_STATUS_TONE[status] };
}
