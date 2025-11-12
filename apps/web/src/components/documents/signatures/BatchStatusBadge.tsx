import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Clock, XCircle, Loader2 } from "lucide-react";

type BatchStatus = "pending" | "in_progress" | "completed" | "cancelled";

interface BatchStatusBadgeProps {
  status: BatchStatus;
  size?: "sm" | "default" | "lg";
}

const statusConfig: Record<
  BatchStatus,
  {
    label: string;
    variant: "default" | "secondary" | "destructive" | "outline";
    icon: React.ComponentType<{ className?: string }>;
    className: string;
  }
> = {
  pending: {
    label: "Pendente",
    variant: "secondary",
    icon: Clock,
    className: "bg-gray-100 text-gray-700 hover:bg-gray-100",
  },
  in_progress: {
    label: "Em Progresso",
    variant: "default",
    icon: Loader2,
    className: "bg-blue-100 text-blue-700 hover:bg-blue-100",
  },
  completed: {
    label: "Concluído",
    variant: "outline",
    icon: CheckCircle2,
    className:
      "bg-green-100 text-green-700 hover:bg-green-100 border-green-200",
  },
  cancelled: {
    label: "Cancelado",
    variant: "destructive",
    icon: XCircle,
    className: "bg-red-100 text-red-700 hover:bg-red-100",
  },
};

export function BatchStatusBadge({
  status,
  size = "default",
}: BatchStatusBadgeProps) {
  const config = statusConfig[status];
  const Icon = config.icon;

  const sizeClasses = {
    sm: "text-xs",
    default: "text-sm",
    lg: "text-base",
  };

  const iconSizeClasses = {
    sm: "h-3 w-3",
    default: "h-4 w-4",
    lg: "h-5 w-5",
  };

  return (
    <Badge
      variant={config.variant}
      className={`${config.className} ${sizeClasses[size]} gap-1.5`}
    >
      <Icon className={iconSizeClasses[size]} />
      {config.label}
    </Badge>
  );
}
