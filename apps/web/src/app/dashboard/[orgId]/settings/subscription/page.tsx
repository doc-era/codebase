"use client";

import { useSubscriptionQuery } from "@/hooks/api/organizations/subscriptions/use-subscription.query";
import { SubscriptionCard } from "@/components/subscription/SubscriptionCard";
import { StripeProductsManager } from "@/components/stripe/StripeProductsManager";
import { ActivateSubscriptionCard } from "@/components/stripe/ActivateSubscriptionCard";
import { CancelSubscriptionDialog } from "@/components/stripe/CancelSubscriptionDialog";
import { CancellationPendingAlert } from "@/components/stripe/CancellationPendingAlert";
import { ReactivateSubscriptionCard } from "@/components/stripe/ReactivateSubscriptionCard";
import { PaymentMethodsManager } from "@/components/stripe/PaymentMethodsManager";
import { StorageUsageCard } from "@/components/subscription/StorageUsageCard";
import { PagesProcessedCard } from "@/components/subscription/PagesProcessedCard";
import { CreditCard } from "lucide-react";
import { StripeProvider } from "@/components/providers/StripeProvider";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { useOrganization } from "@/contexts/OrganizationContext";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { use, useMemo } from "react";
import { SettingsHeader } from "@/components/settings/SettingsSection";
import { buttonClass, Callout, Panel, PanelEmpty, PanelError, PanelHeader, SkeletonLine } from "@/components/de";

type Props = {
  params: Promise<{ orgId: string }>;
};
export default function SubscriptionSettingsPage({ params }: Props) {
  const { orgId } = use(params);
  const t = useTranslations();
  const { currentOrganization } = useOrganization();

  const { data: subscription, isLoading, isError, refetch, isRefetching } = useSubscriptionQuery(orgId);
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
  // A canceled subscription can be activated again, also when it was billed
  // through Stripe (a new Stripe subscription is created for the same customer)
  const shouldShowActivation = useMemo(
    () => (isTrial && !hasStripeSubscription) || isCanceled,
    [isTrial, isCanceled, hasStripeSubscription]
  );
  const hasActiveProducts = useMemo(
    () => subscription?.products?.length || 0 > 0,
    [subscription]
  );

  const headerContent = (
    <SettingsHeader
      title={t("billing.page.title")}
      description={t("billing.page.description")}
    />
  );

  if (isLoading) {
    return (
      <div className="flex flex-col gap-5">
        {headerContent}
        <div className="flex flex-col gap-5" aria-busy="true" aria-label={t("billing.page.loadingLabel")}>
          <SkeletonLine className="h-40 w-full rounded-de-lg" />
          <div className="grid gap-5 md:grid-cols-2">
            <SkeletonLine className="h-56 w-full rounded-de-lg" />
            <SkeletonLine className="h-56 w-full rounded-de-lg" />
          </div>
        </div>
      </div>
    );
  }

  if (!subscription) {
    return (
      <div className="flex flex-col gap-5">
        {headerContent}
        <Panel>
          {isError ? (
            <PanelError title={t("billing.page.loadError")} onRetry={refetch} retrying={isRefetching} />
          ) : (
            <PanelEmpty icon={<CreditCard strokeWidth={1.75} />} title={t("billing.page.emptyTitle")}>
              {t("billing.page.emptyBody")}
            </PanelEmpty>
          )}
        </Panel>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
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
          {!currentOrganization?.document ? (
            <Callout
              tone="danger"
              title={t("billing.page.documentRequiredTitle")}
              actions={
                <Link href={`/dashboard/${orgId}/settings/general`} className={buttonClass({ size: "sm" })}>
                  {t("billing.page.configureDocument")}
                </Link>
              }
            >
              {t("billing.page.documentRequiredBody")}
            </Callout>
          ) : (
            <StripeProvider>
              <ActivateSubscriptionCard orgId={orgId} />
            </StripeProvider>
          )}
        </OrganizationPermissionGuard>
      )}

      {/* Usage */}
      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
        <StorageUsageCard orgId={orgId} />
        <PagesProcessedCard orgId={orgId} />
      </div>

      {/* Cenário B: Assinatura Ativa mas Marcada para Cancelar */}
      {hasCancellationPending && (
        <CancellationPendingAlert
          currentPeriodEnd={subscription.currentPeriodEnd ? new Date(subscription.currentPeriodEnd) : null}
        />
      )}

      {/* Cenário C: Assinatura Completamente Cancelada */}
      {isCanceled && (
        <OrganizationPermissionGuard permission="billing.manage">
          <ReactivateSubscriptionCard />
        </OrganizationPermissionGuard>
      )}

      {/* Products Manager */}
      {/* Not for a canceled subscription: it has no live Stripe subscription to change */}
      {hasStripeSubscription && !isCanceled && <StripeProductsManager orgId={orgId} />}

      {/* Cenário A: Zona de Perigo - Cancelar Assinatura Ativa */}
      {canCancelSubscription && (
        <Panel aria-labelledby="danger-zone-title" className="border-de-danger/40">
          <PanelHeader
            titleId="danger-zone-title"
            title={<span className="text-de-danger">{t("billing.page.dangerZone")}</span>}
            description={t("billing.page.dangerZoneDescription")}
          />
          <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
            <div className="min-w-0">
              <p className="m-0 font-medium text-de-ink">{t("billing.page.cancelTitle")}</p>
              <p className="m-0 text-[13px] leading-[18px] text-de-ink-muted">
                {t("billing.page.cancelDescription")}
              </p>
            </div>
            <CancelSubscriptionDialog
              organizationId={orgId}
              currentPeriodEnd={subscription.currentPeriodEnd ? new Date(subscription.currentPeriodEnd) : null}
            />
          </div>
        </Panel>
      )}
    </div>
  );
}
