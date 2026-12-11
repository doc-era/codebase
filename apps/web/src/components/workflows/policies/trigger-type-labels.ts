import type { MessageKey } from "@doc-era/i18n";
import { ApprovalPolicyTriggerType } from "@/types/enums";

/** Label key of each approval policy trigger type. */
export const TRIGGER_TYPE_LABELS: Record<ApprovalPolicyTriggerType, MessageKey> = {
  [ApprovalPolicyTriggerType.MANUAL]: "workflows.policies.trigger.manual",
  [ApprovalPolicyTriggerType.AUTO_ON_UPLOAD]: "workflows.policies.trigger.autoOnUpload",
};
