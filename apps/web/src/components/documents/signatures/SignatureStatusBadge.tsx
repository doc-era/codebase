"use client";

import { Badge } from "@/components/ui/badge";
import { SignatureRequestStatus } from "@/types/signature";
import { getSignatureStatusLabel, getSignatureStatusColor } from "@/lib/signatureUtils";
import { cn } from "@/lib/utils";

interface SignatureStatusBadgeProps {
  status: SignatureRequestStatus;
  className?: string;
}

export function SignatureStatusBadge({ status, className }: SignatureStatusBadgeProps) {
  const label = getSignatureStatusLabel(status);
  const variant = getSignatureStatusColor(status);

  return (
    <Badge variant={variant} className={cn("", className)}>
      {label}
    </Badge>
  );
}

