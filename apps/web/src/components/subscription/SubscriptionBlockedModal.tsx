"use client";

import { useRouter, useParams } from "next/navigation";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ShieldX, AlertTriangle, Mail, User } from "lucide-react";
import { useOrganization } from "@/contexts/OrganizationContext";

interface SubscriptionBlockedModalProps {
  hasBillingManage: boolean;
  reason: string;
}

export function SubscriptionBlockedModal({
  hasBillingManage,
  reason,
}: SubscriptionBlockedModalProps) {
  const router = useRouter();
  const params = useParams();
  const orgId = params.orgId as string;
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
      <AlertDialogContent className="max-w-md">
        <AlertDialogHeader>
          <div className="flex items-center justify-center mb-4">
            {hasBillingManage ? (
              <div className="h-16 w-16 rounded-full bg-orange-100 flex items-center justify-center">
                <AlertTriangle className="h-8 w-8 text-orange-600" />
              </div>
            ) : (
              <div className="h-16 w-16 rounded-full bg-red-100 flex items-center justify-center">
                <ShieldX className="h-8 w-8 text-red-600" />
              </div>
            )}
          </div>
          <AlertDialogTitle className="text-center text-2xl">
            {hasBillingManage ? "Assinatura Expirada" : "Acesso Bloqueado"}
          </AlertDialogTitle>
          <AlertDialogDescription className="text-center text-base">
            {hasBillingManage ? (
              <div className="space-y-4">
                <p>{getReasonText()}.</p>
                <p>
                  Para continuar usando o sistema, você precisa atualizar sua
                  forma de pagamento ou reativar sua assinatura.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <p>
                  {getReasonText()}. Entre em contato com o administrador da
                  organização para reativar o acesso.
                </p>

                {currentOrganization && (
                  <Alert className="mt-4">
                    <AlertDescription>
                      <div className="space-y-2 text-sm">
                        <div className="flex items-start gap-2">
                          <User className="h-4 w-4 mt-0.5 flex-shrink-0" />
                          <div>
                            <p className="font-medium">
                              Organização: {currentOrganization.name}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-start gap-2">
                          <Mail className="h-4 w-4 mt-0.5 flex-shrink-0" />
                          <p>
                            Entre em contato com um administrador da organização
                            para mais informações.
                          </p>
                        </div>
                      </div>
                    </AlertDescription>
                  </Alert>
                )}
              </div>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {hasBillingManage && (
          <AlertDialogFooter>
            <Button onClick={handleManageSubscription} className="w-full">
              Gerenciar Assinatura
            </Button>
          </AlertDialogFooter>
        )}
      </AlertDialogContent>
    </AlertDialog>
  );
}
