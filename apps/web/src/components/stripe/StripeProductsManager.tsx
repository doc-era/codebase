"use client";

import { useState } from "react";
import { useAvailableProductsQuery } from "@/hooks/api/stripe/use-available-products.query";
import { useUpdateSubscriptionProductsMutation } from "@/hooks/api/stripe/use-update-subscription-products.mutation";
import { useSubscriptionQuery } from "@/hooks/api/organizations/subscriptions/use-subscription.query";
import { Badge, Button, Panel, PanelEmpty, PanelError, PanelHeader, SkeletonLine } from "@/components/de";
import { PricingNote, PricingNotes } from "@/components/subscription/UsagePanel";
import { cn } from "@/lib/utils";
import { Loader2, Package, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { usePermissions } from "../../hooks/use-permissions";
import { useLocale } from "next-intl";
import { formatBRL, formatInteger } from "@/lib/format";

type Props = {
  orgId: string;
};
export const StripeProductsManager = ({ orgId }: Props) => {
  const locale = useLocale();
  const [loadingProductId, setLoadingProductId] = useState<string | null>(null);

  const productsQuery = useAvailableProductsQuery(orgId);
  const subscriptionQuery = useSubscriptionQuery(orgId);
  const { data: products, isLoading: loadingProducts } = productsQuery;
  const { data: subscription, isLoading: loadingSubscription } = subscriptionQuery;
  // Without the subscription we can't tell which products are active, so
  // toggling would add/remove the wrong ones: show an error instead.
  const loadFailed =
    (productsQuery.isError && !products) || (subscriptionQuery.isError && !subscription);
  const retryLoad = () => {
    if (productsQuery.isError) productsQuery.refetch();
    if (subscriptionQuery.isError) subscriptionQuery.refetch();
  };
  const updateProducts = useUpdateSubscriptionProductsMutation();
  const { hasBillingManage } = usePermissions();

  const isLoading = loadingProducts || loadingSubscription;

  // Get active product IDs from subscription
  const activeProductIds = new Set(
    subscription?.products?.map((sp) => sp.id) || []
  );

  const handleToggleProduct = async (productId: string, isActive: boolean) => {
    setLoadingProductId(productId);

    try {
      await updateProducts.mutateAsync({
        organizationId: orgId,
        productIdsToAdd: isActive ? [] : [productId],
        productIdsToRemove: isActive ? [productId] : [],
      });

      toast.success(
        isActive
          ? "Produto removido da assinatura"
          : "Produto adicionado à assinatura"
      );
    } catch (error: unknown) {
      const errorMessage =
        error instanceof Error && "response" in error
          ? (error as { response?: { data?: { message?: string } } }).response
              ?.data?.message
          : undefined;
      toast.error(errorMessage || "Erro ao atualizar assinatura");
    } finally {
      setLoadingProductId(null);
    }
  };

  const formatPrice = (amount: number, currency: string) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: currency.toUpperCase(),
    }).format(amount);
  };

  // Helper to get unit name based on product slug
  const getUnitName = (slug: string): string => {
    if (slug === "document-intelligence") return "páginas";
    if (slug === "gestao-de-documentos") return "GB";
    return "unidades";
  };

  // Helper to calculate base included amount from tiers
  const getBaseIncluded = (
    tiers: { value: number; up_to: number | null }[] | undefined
  ): number => {
    if (!tiers || tiers.length === 0) return 0;

    // Find first tier with value = 0 (free tier)
    const freeTier = tiers.find((tier) => tier.value === 0);
    return freeTier?.up_to || 0;
  };

  const header = (
    <PanelHeader
      titleId="available-products-title"
      title="Produtos disponíveis"
      description="Adicione ou remova produtos da sua assinatura."
    />
  );

  if (isLoading) {
    return (
      <Panel aria-labelledby="available-products-title">
        {header}
        <div
          className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,240px),1fr))] gap-4 p-5"
          aria-busy="true"
          aria-label="Carregando produtos"
        >
          {[0, 1, 2].map((i) => (
            <SkeletonLine key={i} className="h-[200px] w-full rounded-de-md" />
          ))}
        </div>
      </Panel>
    );
  }

  if (loadFailed) {
    return (
      <Panel aria-labelledby="available-products-title">
        {header}
        <PanelError
          title="Não foi possível carregar os produtos"
          onRetry={retryLoad}
          retrying={productsQuery.isRefetching || subscriptionQuery.isRefetching}
        />
      </Panel>
    );
  }

  if (!products || products.length === 0) {
    return (
      <Panel aria-labelledby="available-products-title">
        {header}
        <PanelEmpty icon={<Package strokeWidth={1.75} />} title="Nenhum produto disponível no momento" />
      </Panel>
    );
  }

  return (
    <Panel aria-labelledby="available-products-title">
      {header}
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,240px),1fr))] gap-4 p-5">
        {products.map((product) => {
          const isActive = activeProductIds.has(product.id);
          const isLoading = loadingProductId === product.id;
          const hasTiers = Boolean(product.storageMeteredPrice?.tiers && product.storageMeteredPrice.tiers.length > 0);

          return (
            <li
              key={product.id}
              aria-label={product.name}
              className={cn(
                "flex flex-col gap-3 rounded-de-md border p-4",
                isActive ? "border-de-brand" : "border-de-border"
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="m-0 font-de-display text-base leading-6 font-semibold text-de-ink">{product.name}</h3>
                  {product.stripePrice && (
                    <div className="mt-1.5">
                      {hasTiers && <span className="mb-0.5 block text-xs text-de-ink-muted">Preço base:</span>}
                      <span className="font-de-display text-xl leading-7 font-semibold text-de-ink tabular-nums">
                        {formatPrice(product.price, product.stripePrice.currency)}
                      </span>
                      {product.stripePrice.recurring && (
                        <span className="text-[13px] text-de-ink-muted">
                          /{product.stripePrice.recurring.interval === "month" ? "mês" : "ano"}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                {isActive && <Badge tone="success">Ativo</Badge>}
              </div>

              {product.description && (
                <p className="m-0 text-[13px] leading-[18px] text-de-ink-muted">{product.description}</p>
              )}

              {/* Tiered Pricing Info */}
              {hasTiers && product.storageMeteredPrice && (
                <PricingNotes title="Preço variável por uso">
                  {(() => {
                    const tiers = product.storageMeteredPrice.tiers;
                    const baseIncluded = getBaseIncluded(tiers);
                    const unit = getUnitName(product.slug);

                    return (
                      <>
                        {baseIncluded > 0 && (
                          <PricingNote>
                            {unit === "GB" ? "Primeiros" : "Primeiras"} {formatInteger(baseIncluded, locale)} {unit}:{" "}
                            {unit === "GB" ? "Inclusos" : "Inclusas"} no plano
                          </PricingNote>
                        )}
                        {tiers
                          .filter((tier) => tier.value > 0)
                          .map((tier, index) => {
                            const tierStart =
                              index === 0 && baseIncluded === 0
                                ? 0
                                : (index > 0 ? tiers[index - 1].up_to : baseIncluded) || 0;
                            const tierEnd = tier.up_to;
                            const pricePerUnit = formatBRL(tier.value / 100, locale);

                            return (
                              <PricingNote key={index}>
                                {formatInteger(tierStart + 1, locale)} a {tierEnd ? formatInteger(tierEnd, locale) : "∞"} {unit}: {pricePerUnit}/
                                {unit === "páginas" ? "página" : unit === "GB" ? "GB" : "unidade"}
                              </PricingNote>
                            );
                          })}
                      </>
                    );
                  })()}
                </PricingNotes>
              )}

              <Button
                onClick={() => handleToggleProduct(product.id, isActive)}
                disabled={isLoading || product.slug === "gestao-de-documentos" || !hasBillingManage}
                variant={isActive ? "secondary" : "primary"}
                className="mt-auto w-full"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="animate-spin" aria-hidden="true" />
                    Processando…
                  </>
                ) : product.slug === "gestao-de-documentos" ? (
                  <>Não pode ser removido</>
                ) : isActive ? (
                  <>
                    <X strokeWidth={1.75} aria-hidden="true" />
                    Remover
                  </>
                ) : (
                  <>
                    <Plus strokeWidth={1.75} aria-hidden="true" />
                    Adicionar
                  </>
                )}
              </Button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
};
