"use client";

import { useSubscriptionQuery } from "@/hooks/api/organizations/subscriptions/use-subscription.query";
import { SubscriptionCard } from "@/components/organizations/SubscriptionCard";
import { StripeProductsManager } from "@/components/stripe/StripeProductsManager";
import { ActivateSubscriptionCard } from "@/components/stripe/ActivateSubscriptionCard";
import { CancelSubscriptionDialog } from "@/components/stripe/CancelSubscriptionDialog";
import { CancellationPendingAlert } from "@/components/stripe/CancellationPendingAlert";
import { ReactivateSubscriptionCard } from "@/components/stripe/ReactivateSubscriptionCard";
import { PaymentMethodsManager } from "@/components/stripe/PaymentMethodsManager";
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
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";
import { StripeProvider } from "../../../../../components/providers/StripeProvider";
import { OrganizationPermissionGuard } from "../../../../../components/guards/OrganizationPermissionGuard";
import { useOrganization } from "@/contexts/OrganizationContext";
import Link from "next/link";
import { use, useMemo } from "react";

type Props = {
  params: Promise<{ orgId: string }>;
};
export default function SubscriptionSettingsPage({ params }: Props) {
  const { orgId } = use(params);
  const { currentOrganization } = useOrganization();

  const { data: subscription, isLoading } = useSubscriptionQuery(orgId);
  // Determine subscription states
  const isActive = useMemo(
    () => subscription?.status === "active",
    [subscription]
  );
  const isCanceled = useMemo(
    () => subscription?.status === "canceled",
    [subscription]
  );
  const isTrial = useMemo(
    () => subscription?.status === "trial",
    [subscription]
  );
  const hasCancellationPending = useMemo(
    () => isActive && subscription?.canceledAt !== null,
    [subscription, isActive]
  );
  const hasStripeSubscription = useMemo(
    () =>
      subscription?.paymentProvider === "stripe" &&
      subscription?.providerSubscriptionId,
    [subscription]
  );
  const canCancelSubscription = useMemo(
    () => isActive && !hasCancellationPending && hasStripeSubscription,
    [isActive, hasCancellationPending, hasStripeSubscription]
  );
  const shouldShowActivation = useMemo(
    () => (isTrial || isCanceled) && !hasStripeSubscription,
    [isTrial, isCanceled, hasStripeSubscription]
  );
  const hasActiveProducts = useMemo(
    () => subscription?.products?.length || 0 > 0,
    [subscription]
  );

  const headerContent = (
    <div className="relative overflow-hidden rounded-lg border bg-gradient-to-br from-card via-card to-muted/20 p-4 sm:p-6 shadow-sm">
      {/* Gradiente sutil de fundo */}
      <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 opacity-50" />
      
      <div className="relative space-y-1 sm:space-y-2">
        <h2 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight">
          <span className="bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
            Assinatura
          </span>
        </h2>
        <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
          Gerencie sua assinatura e produtos
        </p>
      </div>
    </div>
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        {headerContent}
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  if (!subscription) {
    return (
      <div className="space-y-6">
        {headerContent}
        <p className="text-muted-foreground">Nenhuma assinatura encontrada</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {headerContent}

      {/* Current Subscription Status */}
      <SubscriptionCard subscription={subscription} />

      {/* Payment Methods Manager - Show for active subscriptions with Stripe */}
      {hasStripeSubscription && (
        <OrganizationPermissionGuard permission="billing.manage">
          <StripeProvider>
            <PaymentMethodsManager orgId={orgId} />
          </StripeProvider>
        </OrganizationPermissionGuard>
      )}

      {/* Activation Card - Show for trial/canceled with products */}
      {shouldShowActivation && hasActiveProducts && (
        <OrganizationPermissionGuard permission="billing.manage">
          <Separator />
          {!currentOrganization?.document ? (
            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Documento da Organização Necessário</AlertTitle>
              <AlertDescription className="space-y-3">
                <p>
                  Para ativar sua assinatura, é necessário configurar o CPF/CNPJ
                  da organização.
                </p>
                <Link href={`/dashboard/${orgId}/settings/general`}>
                  <Button variant="outline" size="sm">
                    Configurar Documento
                  </Button>
                </Link>
              </AlertDescription>
            </Alert>
          ) : (
            <StripeProvider>
              <ActivateSubscriptionCard orgId={orgId} />
            </StripeProvider>
          )}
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
      {hasStripeSubscription && <StripeProductsManager orgId={orgId} />}

      {/* Cenário A: Zona de Perigo - Cancelar Assinatura Ativa */}
      {canCancelSubscription && (
        <>
          <Separator />
          <Card variant="elevated" className="border-destructive">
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
              <div className="flex items-center justify-between rounded-lg border p-4 transition-all duration-200 hover:bg-muted/50">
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
