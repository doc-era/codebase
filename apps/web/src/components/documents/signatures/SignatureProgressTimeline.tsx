"use client";

import { SignatureRequestSigner, SignatureFlowType, SignerStatus } from "@/types/signature";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface SignatureProgressTimelineProps {
  signers: SignatureRequestSigner[];
  flowType: SignatureFlowType;
}

export function SignatureProgressTimeline({
  signers,
  flowType,
}: SignatureProgressTimelineProps) {
  const getInitials = (name: string) => {
    const parts = name.split(" ");
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const getStatusConfig = (status: SignerStatus) => {
    switch (status) {
      case SignerStatus.SIGNED:
        return {
          icon: CheckCircle2,
          bgColor: "bg-green-100",
          iconColor: "text-green-600",
          borderColor: "border-green-300",
        };
      case SignerStatus.DECLINED:
        return {
          icon: XCircle,
          bgColor: "bg-red-100",
          iconColor: "text-red-600",
          borderColor: "border-red-300",
        };
      case SignerStatus.PENDING:
      default:
        return {
          icon: Clock,
          bgColor: "bg-gray-100",
          iconColor: "text-gray-500",
          borderColor: "border-gray-300",
        };
    }
  };

  const sortedSigners = [...signers].sort((a, b) => a.order - b.order);

  // Find the first pending signer in sequential flow
  const firstPendingSigner = 
    flowType === SignatureFlowType.SEQUENTIAL
      ? sortedSigners.find((s) => s.status === SignerStatus.PENDING)
      : null;

  return (
    <div className="w-full overflow-x-auto">
      <div className="flex items-start gap-2 min-w-max py-4">
        {sortedSigners.map((signer, index) => {
          const config = getStatusConfig(signer.status);
          const Icon = config.icon;
          const isCurrentSigner = firstPendingSigner?.id === signer.id;

          return (
            <div key={signer.id} className="flex items-center">
              {/* Signer Card */}
              <div className="flex flex-col items-center gap-2">
                {/* Order badge for sequential flow */}
                {flowType === SignatureFlowType.SEQUENTIAL && (
                  <div className="text-xs font-medium text-muted-foreground">
                    #{signer.order + 1}
                  </div>
                )}

                {/* Avatar with status */}
                <div
                  className={cn(
                    "relative",
                    isCurrentSigner && "animate-pulse"
                  )}
                >
                  <Avatar
                    className={cn(
                      "h-12 w-12 border-2",
                      config.bgColor,
                      config.borderColor,
                      isCurrentSigner && "ring-2 ring-primary ring-offset-2"
                    )}
                  >
                    <AvatarFallback className={cn("text-sm font-semibold", config.iconColor)}>
                      {getInitials(signer.name)}
                    </AvatarFallback>
                  </Avatar>

                  {/* Status icon */}
                  <div
                    className={cn(
                      "absolute -bottom-1 -right-1 rounded-full bg-white p-0.5 border",
                      config.borderColor
                    )}
                  >
                    <Icon className={cn("h-4 w-4", config.iconColor)} />
                  </div>
                </div>

                {/* Signer name */}
                <div className="flex flex-col items-center gap-0.5 max-w-[120px]">
                  <p
                    className={cn(
                      "text-xs font-medium text-center truncate w-full",
                      isCurrentSigner && "text-primary font-semibold"
                    )}
                    title={signer.name}
                  >
                    {signer.name}
                  </p>
                  {signer.isExternal && (
                    <span className="text-[10px] text-muted-foreground">
                      (externo)
                    </span>
                  )}
                </div>
              </div>

              {/* Connector line */}
              {index < sortedSigners.length - 1 && (
                <div className="flex items-center px-2">
                  <div
                    className={cn(
                      "h-0.5 w-8",
                      flowType === SignatureFlowType.SEQUENTIAL
                        ? "bg-primary"
                        : "border-t-2 border-dashed border-primary",
                      signer.status === SignerStatus.SIGNED && sortedSigners[index + 1].status === SignerStatus.SIGNED
                        ? "bg-green-500"
                        : signer.status === SignerStatus.SIGNED
                        ? "bg-gradient-to-r from-green-500 to-gray-300"
                        : "bg-gray-300"
                    )}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

