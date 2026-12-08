"use client";

import { useRouter } from "next/navigation";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ShieldX, TriangleAlert, Mail, Building2 } from "lucide-react";
import { Button } from "@/components/de";
import { dialogClass, dialogTitleClass } from "@/components/customers/ui";
import { cn } from "@/lib/utils";
import { useOrganization } from "@/contexts/OrganizationContext";

interface SubscriptionBlockedModalProps {
  hasBillingManage: boolean;
  reason: string;
  orgId: string;
}

export function SubscriptionBlockedModal({
  hasBillingManage,
  reason,
  orgId,
}: SubscriptionBlockedModalProps) {
  const router = useRouter();
  const { currentOrganization } = useOrganization();

  const handleManageSubscription = () => {
    router.push(`/dashboard/${orgId}/settings/subscription`);
  };

  // Get reason description
  const getReasonText = () => {
    switch (reason) {
      case "canceled":
        return "A assinatura foi cancelada";
      case "past_due":
        return "A assinatura está com pagamento atrasado";
      case "paused":
        return "A assinatura está pausada";
      case "expired":
        return "A assinatura expirou";
      default:
        return "A assinatura não está mais ativa";
    }
  };

  return (
    <AlertDialog open={true}>
      <AlertDialogContent className={cn(dialogClass, "max-w-md")}>
        <AlertDialogHeader className="items-center text-center sm:text-center">
          <span
            className={cn(
              "mb-2 grid size-12 place-items-center rounded-de-lg [&_svg]:size-6",
              hasBillingManage ? "bg-de-warning-soft text-de-warning" : "bg-de-danger-soft text-de-danger"
            )}
            aria-hidden="true"
          >
            {hasBillingManage ? <TriangleAlert strokeWidth={1.75} /> : <ShieldX strokeWidth={1.75} />}
          </span>
          <AlertDialogTitle className={cn(dialogTitleClass, "text-xl leading-7")}>
            {hasBillingManage ? "Assinatura expirada" : "Acesso bloqueado"}
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-3 text-sm leading-5 text-de-ink-muted">
              {hasBillingManage ? (
                <>
                  <p className="m-0">{getReasonText()}.</p>
                  <p className="m-0">
                    Para continuar usando o sistema, você precisa atualizar sua forma de pagamento ou reativar sua
                    assinatura.
                  </p>
                </>
              ) : (
                <>
                  <p className="m-0">
                    {getReasonText()}. Entre em contato com o administrador da organização para reativar o acesso.
                  </p>

                  {currentOrganization && (
                    <div className="mt-1 flex flex-col gap-2 rounded-de-md bg-de-surface-sunken px-4 py-3 text-left text-[13px] leading-[18px]">
                      <p className="m-0 flex items-start gap-2 font-medium text-de-ink">
                        <Building2 className="mt-px size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        Organização: {currentOrganization.name}
                      </p>
                      <p className="m-0 flex items-start gap-2">
                        <Mail className="mt-px size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        Entre em contato com um administrador da organização para mais informações.
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {hasBillingManage && (
          <AlertDialogFooter>
            <Button variant="primary" onClick={handleManageSubscription} className="w-full">
              Gerenciar assinatura
            </Button>
          </AlertDialogFooter>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
