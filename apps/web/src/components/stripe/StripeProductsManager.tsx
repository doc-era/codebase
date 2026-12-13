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
import { useLocale, useTranslations } from "next-intl";
import { formatBRL, formatInteger, formatMoney } from "@/lib/format";
import { useProductText } from "@/i18n/use-product-text";
import { billingErrorMessage } from "./billing-error";

type Props = {
  orgId: string;
};
export const StripeProductsManager = ({ orgId }: Props) => {
  const t = useTranslations();
  const locale = useLocale();
  const productText = useProductText();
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

      toast.success(isActive ? t("billing.products.removedSuccess") : t("billing.products.addedSuccess"));
    } catch (error: unknown) {
      toast.error(billingErrorMessage(error, t("billing.products.updateError")));
    } finally {
      setLoadingProductId(null);
    }
  };

  // Each amount keeps its own currency; only the number format follows the language.
  const formatPrice = (amount: number, currency: string) => formatMoney(amount, currency, locale);

  // Usage unit of the metered price, by product slug (picks the wording in the catalog)
  const getUnitName = (slug: string): "pages" | "gb" | "units" => {
    if (slug === "document-intelligence") return "pages";
    if (slug === "gestao-de-documentos") return "gb";
    return "units";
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
      title={t("billing.products.title")}
      description={t("billing.products.description")}
    />
  );

  if (isLoading) {
    return (
      <Panel aria-labelledby="available-products-title">
        {header}
        <div
          className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,240px),1fr))] gap-4 p-5"
          aria-busy="true"
          aria-label={t("billing.products.loadingLabel")}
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
          title={t("billing.products.loadError")}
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
        <PanelEmpty icon={<Package strokeWidth={1.75} />} title={t("billing.products.empty")} />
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
              aria-label={productText.name(product)}
              className={cn(
                "flex flex-col gap-3 rounded-de-md border p-4",
                isActive ? "border-de-brand" : "border-de-border"
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="m-0 font-de-display text-base leading-6 font-semibold text-de-ink">{productText.name(product)}</h3>
                  {product.stripePrice && (
                    <div className="mt-1.5">
                      {hasTiers && <span className="mb-0.5 block text-xs text-de-ink-muted">{t("billing.products.basePrice")}</span>}
                      <span className="font-de-display text-xl leading-7 font-semibold text-de-ink tabular-nums">
                        {formatPrice(product.price, product.stripePrice.currency)}
                      </span>
                      {product.stripePrice.recurring && (
                        <span className="text-[13px] text-de-ink-muted">
                          {t("billing.products.perInterval", { interval: product.stripePrice.recurring.interval })}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                {isActive && <Badge tone="success">{t("billing.products.active")}</Badge>}
              </div>

              {product.description && (
                <p className="m-0 text-[13px] leading-[18px] text-de-ink-muted">{productText.description(product)}</p>
              )}

              {/* Tiered Pricing Info */}
              {hasTiers && product.storageMeteredPrice && (
                <PricingNotes title={t("billing.products.variablePricing")}>
                  {(() => {
                    const tiers = product.storageMeteredPrice.tiers;
                    const baseIncluded = getBaseIncluded(tiers);
                    const unit = getUnitName(product.slug);

                    return (
                      <>
                        {baseIncluded > 0 && (
                          <PricingNote>
                            {t("billing.products.includedFirst", { unit, count: formatInteger(baseIncluded, locale) })}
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
                                {t("billing.products.tier", {
                                  unit,
                                  from: formatInteger(tierStart + 1, locale),
                                  to: tierEnd ? formatInteger(tierEnd, locale) : "∞",
                                  price: pricePerUnit,
                                })}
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
                    {t("billing.products.processing")}
                  </>
                ) : product.slug === "gestao-de-documentos" ? (
                  <>{t("billing.products.cannotRemove")}</>
                ) : isActive ? (
                  <>
                    <X strokeWidth={1.75} aria-hidden="true" />
                    {t("billing.products.remove")}
                  </>
                ) : (
                  <>
                    <Plus strokeWidth={1.75} aria-hidden="true" />
                    {t("billing.products.add")}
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
