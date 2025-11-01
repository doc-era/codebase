"use client";

import { Badge } from "@/components/ui/badge";
import { SignerStatus } from "@/types/signature";
import { getSignerStatusLabel, getSignerStatusColor } from "@/lib/signatureUtils";
import { cn } from "@/lib/utils";

interface SignerStatusBadgeProps {
  status: SignerStatus;
  className?: string;
}

export function SignerStatusBadge({ status, className }: SignerStatusBadgeProps) {
  const label = getSignerStatusLabel(status);
  const variant = getSignerStatusColor(status);

  return (
    <Badge variant={variant} className={cn("text-xs", className)}>
      {label}
    </Badge>
  );
}

