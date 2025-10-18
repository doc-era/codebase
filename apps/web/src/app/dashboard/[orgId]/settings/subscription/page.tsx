"use client";

import { useParams } from "next/navigation";
import { useSubscriptionQuery } from "@/hooks/api/organizations/subscriptions/use-subscription.query";
import { SubscriptionCard } from "@/components/organizations/SubscriptionCard";
import { StripeProductsManager } from "@/components/stripe/StripeProductsManager";
import { ActivateSubscriptionCard } from "@/components/stripe/ActivateSubscriptionCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertCircle } from "lucide-react";
import { StripeProvider } from "../../../../../components/providers/StripeProvider";

export default function SubscriptionSettingsPage() {
  const params = useParams();
  const orgId = params.orgId as string;

  const { data: subscription, isLoading } = useSubscriptionQuery(orgId);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Assinatura</h1>
          <p className="text-muted-foreground">
            Informações sobre a assinatura da organização
          </p>
        </div>
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  if (!subscription) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Assinatura</h1>
          <p className="text-muted-foreground">
            Informações sobre a assinatura da organização
          </p>
        </div>
        <p>Nenhuma assinatura encontrada</p>
      </div>
    );
  }

  const isTrialOrInactive =
    subscription.status === "trial" || subscription.status === "canceled";
  const hasStripeSubscription =
    subscription.paymentProvider === "stripe" &&
    subscription.providerSubscriptionId;

  const hasActiveProducts = subscription.products?.length || 0 > 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Assinatura</h1>
        <p className="text-muted-foreground">
          Gerencie sua assinatura e produtos
        </p>
      </div>

      {/* Current Subscription Status */}
      <SubscriptionCard subscription={subscription} />

      <Separator />

      {/* Products Manager */}
      <StripeProductsManager />

      {/* Activation Card - Only show if trial/inactive and has products */}
      {isTrialOrInactive && hasActiveProducts && !hasStripeSubscription && (
        <StripeProvider>
          <Separator />
          <ActivateSubscriptionCard />
        </StripeProvider>
      )}

      {/* Warning if no products selected */}
      {!hasActiveProducts && (
        <>
          <Separator />
          <Alert>
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Nenhum produto selecionado</AlertTitle>
            <AlertDescription>
              Selecione pelo menos um produto para ativar sua assinatura.
            </AlertDescription>
          </Alert>
        </>
      )}
    </div>
  );
}
