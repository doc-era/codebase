"use client";

import { Badge } from "@/components/ui/badge";
import { SignerStatus } from "@/types/signature";
import { getSignerStatusColor } from "@/lib/signatureUtils";
import { SIGNER_STATUS_LABEL } from "@/components/signatures/status";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

interface SignerStatusBadgeProps {
  status: SignerStatus;
  className?: string;
}

export function SignerStatusBadge({ status, className }: SignerStatusBadgeProps) {
  const t = useTranslations();
  const label = t(SIGNER_STATUS_LABEL[status]);
  const variant = getSignerStatusColor(status);

  return (
    <Badge variant={variant} className={cn("text-xs", className)}>
      {label}
    </Badge>
  );
}

