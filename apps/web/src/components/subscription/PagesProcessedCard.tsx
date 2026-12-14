"use client";

import { useOcrUsageQuery } from "@/hooks/api/organizations/ocr/use-ocr-usage.query";
import { Callout, PanelError, SkeletonLine } from "@/components/de";
import { PricingNote, PricingNotes, UsageMeter, UsagePanel } from "./UsagePanel";
import { useAvailableProductsQuery } from "../../hooks/api/stripe/use-available-products.query";
import { useMemo, type ReactNode } from "react";
import { useOrganizationProducts, useProductsErrorMessage } from "../../hooks/use-product";
import { useLocale, useTranslations } from "next-intl";
import { formatBRL, formatInteger } from "@/lib/format";

interface PagesProcessedCardProps {
  orgId: string;
}

export function PagesProcessedCard({ orgId }: PagesProcessedCardProps) {
  const t = useTranslations();
  const locale = useLocale();
  const productsError = useProductsErrorMessage();
  const { data: products } = useAvailableProductsQuery(orgId);

  const documentIntelligenceProduct = useMemo(() => {
    return products?.find(
      (product) => product.slug === "document-intelligence"
    );
  }, [products]);

  const { data: ocrData, isLoading, isError, refetch, isRefetching } = useOcrUsageQuery(orgId);
  const {
    productStatus,
    refetch: retryProducts,
    isRefetching: isRetryingProducts,
  } = useOrganizationProducts(orgId);
  const documentIntelligenceStatus = productStatus("document-intelligence");

  const pagesIncluded = useMemo(() => {
    if (!documentIntelligenceProduct) {
      return 0;
    }

    return (
      documentIntelligenceProduct.storageMeteredPrice?.tiers?.[0]?.up_to || 0
    );
  }, [documentIntelligenceProduct]);

  const overagePricePerPage = useMemo(() => {
    if (!documentIntelligenceProduct) {
      return 0;
    }

    return (
      documentIntelligenceProduct.storageMeteredPrice?.tiers?.[0]?.value || 0
    );
  }, [documentIntelligenceProduct]);

  const usedPages = useMemo(() => {
    if (!ocrData) {
      return 0;
    }

    return ocrData.totalPages;
  }, [ocrData]);

  const percentageUsed = useMemo(() => {
    if (!ocrData || !pagesIncluded) {
      return 0;
    }

    return (usedPages / pagesIncluded) * 100;
  }, [usedPages, pagesIncluded, ocrData]);

  const overagePages = useMemo(() => {
    if (!usedPages || !pagesIncluded) {
      return 0;
    }

    return Math.max(0, usedPages - pagesIncluded);
  }, [usedPages, pagesIncluded]);

  const isOverLimit = useMemo(() => {
    if (!usedPages || !pagesIncluded) {
      return false;
    }

    return usedPages > pagesIncluded;
  }, [usedPages, pagesIncluded]);

  const isNearLimit = useMemo(() => {
    if (!percentageUsed || isOverLimit) {
      return false;
    }

    return percentageUsed > 80 && !isOverLimit;
  }, [percentageUsed, isOverLimit]);

  // Calculate estimated cost based on tiers
  const tiers = useMemo(() => {
    return documentIntelligenceProduct?.storageMeteredPrice?.tiers || [];
  }, [documentIntelligenceProduct]);

  const estimatedCost = useMemo(() => {
    if (!isOverLimit || tiers.length === 0) {
      return 0;
    }

    let totalCost = 0;
    let remainingPages = overagePages;

    for (let i = 0; i < tiers.length; i++) {
      const tier = tiers[i];
      const tierStart = i === 0 ? pagesIncluded : tiers[i - 1].up_to || 0;
      const tierEnd = tier.up_to || Infinity;
      const pricePerPage = tier.value / 100; // Convert from cents to reais (R$)

      if (usedPages <= tierStart) break;

      const pagesInThisTier = Math.min(
        remainingPages,
        Math.max(0, Math.min(usedPages, tierEnd) - tierStart)
      );

      totalCost += pagesInThisTier * pricePerPage;
      remainingPages -= pagesInThisTier;

      if (remainingPages <= 0) {
        break;
      }
    }

    return totalCost;
  }, [isOverLimit, tiers, usedPages, pagesIncluded, overagePages]);

  const strong = (chunks: ReactNode) => <strong>{chunks}</strong>;
  const overLimitMessage = t.rich("org.usage.pages.overLimit", { pages: formatInteger(overagePages, locale), strong });
  const estimatedCostMessage = t.rich("org.usage.estimatedCost", { cost: formatBRL(estimatedCost, locale), strong });

  const panel = { id: "pages-processed-title", title: t("org.usage.pages.title") };

  // Don't show the panel if the product is not active
  if (documentIntelligenceStatus === "inactive") {
    return null;
  }

  // The plan failed to load: say so rather than hiding the panel as if the product were off.
  if (documentIntelligenceStatus === "error") {
    return (
      <UsagePanel {...panel}>
        <PanelError
          title={t("org.ui.planCheckError")}
          onRetry={() => retryProducts()}
          retrying={isRetryingProducts}
          className="py-4"
        >
          {productsError}
        </PanelError>
      </UsagePanel>
    );
  }

  if (documentIntelligenceStatus === "loading" || isLoading) {
    return (
      <UsagePanel {...panel} description={t("org.usage.pages.loadingDescription")}>
        <div className="flex flex-col gap-3" aria-busy="true" aria-label={t("org.ui.loading")}>
          <SkeletonLine className="h-4 w-2/3" />
          <SkeletonLine className="h-1.5 w-full" />
          <SkeletonLine className="h-16 w-full" />
        </div>
      </UsagePanel>
    );
  }

  if (!ocrData) {
    return (
      <UsagePanel {...panel}>
        {isError ? (
          <PanelError
            title={t("org.usage.pages.loadError")}
            onRetry={refetch}
            retrying={isRefetching}
            className="py-4"
          />
        ) : (
          <p className="m-0 text-[13px] text-de-ink-muted">{t("org.usage.noData")}</p>
        )}
      </UsagePanel>
    );
  }

  return (
    <UsagePanel {...panel} description={t("org.usage.pages.description")}>
      <UsageMeter
        label={t("org.usage.pages.title")}
        summary={t("org.usage.pages.summary", { used: formatInteger(usedPages, locale), included: formatInteger(pagesIncluded, locale) })}
        percentage={percentageUsed}
        isNearLimit={isNearLimit}
        isOverLimit={isOverLimit}
      />

      <p className="m-0 text-[13px] text-de-ink-muted tabular-nums">
        {t("org.usage.pages.documents", { count: ocrData.documentCount })}
      </p>

      {isNearLimit && (
        <Callout tone="warning">
          {t("org.usage.pages.nearLimit")}
        </Callout>
      )}

      {isOverLimit && (
        <Callout tone="danger">
          {overLimitMessage}
          <br />
          {estimatedCostMessage}
        </Callout>
      )}

      <PricingNotes title={t("org.usage.billingTitle")}>
        <PricingNote>{t("org.usage.pages.firstIncluded", { pages: formatInteger(pagesIncluded, locale) })}</PricingNote>
        {tiers.length > 0 ? (
          tiers
            .filter((tier) => Boolean(tier.value))
            .map((tier, index) => {
              const tierStart = index === 0 ? pagesIncluded : tiers[index - 1].up_to || 0;
              const tierEnd = tier.up_to;
              const pricePerPage = formatBRL(tier.value / 100, locale);

              return (
                <PricingNote key={index}>
                  {tierEnd
                    ? t("org.usage.pages.tierRange", { from: formatInteger(tierStart + 1, locale), to: formatInteger(tierEnd, locale), price: pricePerPage })
                    : t("org.usage.pages.tierOpen", { from: formatInteger(tierStart + 1, locale), price: pricePerPage })}
                </PricingNote>
              );
            })
        ) : (
          <PricingNote>
            {t("org.usage.pages.above", { pages: formatInteger(pagesIncluded, locale), price: formatBRL(overagePricePerPage, locale) })}
          </PricingNote>
        )}
        <PricingNote className="mt-1">{t("org.usage.billingNote")}</PricingNote>
      </PricingNotes>

      {ocrData.lastProcessedAt && (
        <p className="m-0 text-xs text-de-ink-subtle">
          {t("org.usage.pages.lastProcessed", { date: new Date(ocrData.lastProcessedAt).toLocaleString(locale) })}
        </p>
      )}
    </UsagePanel>
  );
}
