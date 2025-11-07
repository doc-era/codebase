"use client";

import { useSubscriptionQuery } from "@/hooks/api/organizations/subscriptions/use-subscription.query";
import { SubscriptionCard } from "@/components/organizations/SubscriptionCard";
import { StripeProductsManager } from "@/components/stripe/StripeProductsManager";
import { ActivateSubscriptionCard } from "@/components/stripe/ActivateSubscriptionCard";
import { CancelSubscriptionDialog } from "@/components/stripe/CancelSubscriptionDialog";
import { CancellationPendingAlert } from "@/components/stripe/CancellationPendingAlert";
import { ReactivateSubscriptionCard } from "@/components/stripe/ReactivateSubscriptionCard";
import { StorageUsageCard } from "@/components/subscription/StorageUsageCard";
import { PagesProcessedCard } from "@/components/subscription/PagesProcessedCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AlertCircle, AlertTriangle } from "lucide-react";
import { StripeProvider } from "../../../../../components/providers/StripeProvider";
import { OrganizationPermissionGuard } from "../../../../../components/guards/OrganizationPermissionGuard";
import { use } from "react";

type Props = {
  params: Promise<{ orgId: string }>;
};
export default function SubscriptionSettingsPage({ params }: Props) {
  const { orgId } = use(params);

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

  // Determine subscription states
  const isActive = subscription.status === "active";
  const isCanceled = subscription.status === "canceled";
  const isTrial = subscription.status === "trial";
  const hasCancellationPending = isActive && subscription.canceledAt !== null;
  const hasStripeSubscription =
    subscription.paymentProvider === "stripe" &&
    subscription.providerSubscriptionId;

  // Determine what to show
  const canCancelSubscription =
    isActive && !hasCancellationPending && hasStripeSubscription;

  const shouldShowActivation =
    (isTrial || isCanceled) && !hasStripeSubscription;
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

      {/* Activation Card - Show for trial/canceled with products */}
      {shouldShowActivation && hasActiveProducts && (
        <OrganizationPermissionGuard permission="billing.manage">
          <StripeProvider>
            <Separator />
            <ActivateSubscriptionCard orgId={orgId} />
          </StripeProvider>
        </OrganizationPermissionGuard>
      )}

      <Separator />

      {/* Usage Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[1fr_1fr] gap-4">
        <StorageUsageCard orgId={orgId} />
        <PagesProcessedCard orgId={orgId} />
      </div>

      {/* Cenário B: Assinatura Ativa mas Marcada para Cancelar */}
      {hasCancellationPending && (
        <>
          <Separator />
          <CancellationPendingAlert
            currentPeriodEnd={
              subscription.currentPeriodEnd
                ? new Date(subscription.currentPeriodEnd)
                : null
            }
          />
        </>
      )}

      {/* Cenário C: Assinatura Completamente Cancelada */}
      {isCanceled && (
        <OrganizationPermissionGuard permission="billing.manage">
          <Separator />
          <ReactivateSubscriptionCard />
        </OrganizationPermissionGuard>
      )}

      {/* Products Manager - Sempre mostrar */}
      <StripeProductsManager orgId={orgId} />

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

      {/* Cenário A: Zona de Perigo - Cancelar Assinatura Ativa */}
      {canCancelSubscription && (
        <>
          <Separator />
          <Card className="border-destructive">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive">
                <AlertTriangle className="h-5 w-5" />
                Zona de Perigo
              </CardTitle>
              <CardDescription>
                Ações irreversíveis relacionadas à sua assinatura
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div className="space-y-1">
                  <p className="font-medium">Cancelar Assinatura</p>
                  <p className="text-sm text-muted-foreground">
                    Você manterá acesso até o fim do período atual
                  </p>
                </div>
                <CancelSubscriptionDialog
                  organizationId={orgId}
                  currentPeriodEnd={
                    subscription.currentPeriodEnd
                      ? new Date(subscription.currentPeriodEnd)
                      : null
                  }
                />
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
