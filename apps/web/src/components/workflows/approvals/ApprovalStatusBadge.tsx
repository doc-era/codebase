import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2,
  Clock,
  XCircle,
  PlayCircle,
  Ban,
  MinusCircle,
} from "lucide-react";

type ApprovalStatus =
  | "pending"
  | "in_progress"
  | "approved"
  | "rejected"
  | "cancelled"
  | "skipped";

interface ApprovalStatusBadgeProps {
  status: ApprovalStatus;
  size?: "sm" | "md" | "lg";
}

const statusConfig: Record<
  ApprovalStatus,
  {
    label: string;
    variant:
      | "default"
      | "secondary"
      | "destructive"
      | "outline"
      | "success"
      | "warning";
    icon: typeof Clock;
  }
> = {
  pending: {
    label: "Pendente",
    variant: "secondary",
    icon: Clock,
  },
  in_progress: {
    label: "Em Andamento",
    variant: "warning",
    icon: PlayCircle,
  },
  approved: {
    label: "Aprovado",
    variant: "success",
    icon: CheckCircle2,
  },
  rejected: {
    label: "Rejeitado",
    variant: "destructive",
    icon: XCircle,
  },
  cancelled: {
    label: "Cancelado",
    variant: "outline",
    icon: Ban,
  },
  skipped: {
    label: "Pulado",
    variant: "secondary",
    icon: MinusCircle,
  },
};

export function ApprovalStatusBadge({
  status,
  size = "md",
}: ApprovalStatusBadgeProps) {
  const config = statusConfig[status];
  const Icon = config.icon;

  const sizeClasses = {
    sm: "text-xs px-2 py-0.5",
    md: "text-sm px-2.5 py-1",
    lg: "text-base px-3 py-1.5",
  };

  const iconSize = {
    sm: 12,
    md: 14,
    lg: 16,
  };

  return (
    <Badge variant={config.variant} className={sizeClasses[size]}>
      <Icon className="mr-1" size={iconSize[size]} />
      {config.label}
    </Badge>
  );
}
