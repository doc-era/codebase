"use client";

import { SignatureRequestSigner, SignatureFlowType } from "@/types/signature";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { SignerStatusBadge } from "./SignerStatusBadge";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";

interface SignersListProps {
  signers: SignatureRequestSigner[];
  flowType: SignatureFlowType;
  compact?: boolean;
}

export function SignersList({ signers, flowType, compact = false }: SignersListProps) {
  const getInitials = (name: string) => {
    const parts = name.split(" ");
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const sortedSigners = [...signers].sort((a, b) => a.order - b.order);

  return (
    <div className={cn("space-y-2", compact && "space-y-1")}>
      {sortedSigners.map((signer) => (
        <div
          key={signer.id}
          className={cn(
            "flex items-center gap-3 p-2 rounded-md border bg-card",
            compact && "p-1.5"
          )}
        >
          <Avatar className={cn("h-8 w-8", compact && "h-6 w-6")}>
            <AvatarFallback className="text-xs">
              {getInitials(signer.name)}
            </AvatarFallback>
          </Avatar>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              {flowType === SignatureFlowType.SEQUENTIAL && (
                <span className="text-xs font-medium text-muted-foreground">
                  #{signer.order + 1}
                </span>
              )}
              <p className={cn("font-medium truncate", compact && "text-sm")}>
                {signer.name}
              </p>
              {signer.isExternal && (
                <span className="text-xs text-muted-foreground">(externo)</span>
              )}
            </div>
            {!compact && (
              <p className="text-xs text-muted-foreground truncate">{signer.email}</p>
            )}
            {!compact && signer.signedAt && (
              <p className="text-xs text-muted-foreground">
                Assinado em{" "}
                {format(new Date(signer.signedAt), "dd/MM/yyyy 'às' HH:mm", {
                  locale: ptBR,
                })}
              </p>
            )}
            {!compact && signer.declinedAt && (
              <p className="text-xs text-muted-foreground">
                Recusado em{" "}
                {format(new Date(signer.declinedAt), "dd/MM/yyyy 'às' HH:mm", {
                  locale: ptBR,
                })}
                {signer.declineReason && ` - ${signer.declineReason}`}
              </p>
            )}
          </div>

          <SignerStatusBadge status={signer.status} />
        </div>
      ))}
    </div>
  );
}

