"use client";

import { useStorageUsageQuery } from "@/hooks/api/organizations/storage/use-storage-usage.query";
import { Callout, PanelError, SkeletonLine } from "@/components/de";
import { PricingNote, PricingNotes, UsageMeter, UsagePanel } from "./UsagePanel";
import { useAvailableProductsQuery } from "../../hooks/api/stripe/use-available-products.query";
import { useMemo, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { formatBRL, formatDecimal2, formatInteger } from "@/lib/format";

interface StorageUsageCardProps {
  orgId: string;
}

export function StorageUsageCard({ orgId }: StorageUsageCardProps) {
  const t = useTranslations();
  const locale = useLocale();
  const { data: products } = useAvailableProductsQuery(orgId);

  const defaultProduct = useMemo(() => {
    return products?.find((product) => product.slug === "gestao-de-documentos");
  }, [products]);

  const { data: storageData, isLoading, isError, refetch, isRefetching } = useStorageUsageQuery(orgId);

  const storageIncludedGB = useMemo(() => {
    if (!defaultProduct) {
      return 0;
    }

    return defaultProduct.storageMeteredPrice?.tiers?.[0]?.up_to || 100;
  }, [defaultProduct]);

  const overagePricePerGB = useMemo(() => {
    if (!defaultProduct) {
      return 0;
    }

    return defaultProduct.storageMeteredPrice?.tiers?.[0]?.value || 0;
  }, [defaultProduct]);

  const usedGB = useMemo(() => {
    if (!storageData) {
      return 0;
    }

    return storageData.storageGB;
  }, [storageData]);

  const percentageUsed = useMemo(() => {
    if (!storageData) {
      return 0;
    }

    return (usedGB / storageIncludedGB) * 100;
  }, [usedGB, storageIncludedGB, storageData]);

  const overageGB = useMemo(() => {
    if (!usedGB || !storageIncludedGB) {
      return 0;
    }

    return Math.max(0, usedGB - storageIncludedGB);
  }, [usedGB, storageIncludedGB]);

  const isOverLimit = useMemo(() => {
    if (!usedGB || !storageIncludedGB) {
      return false;
    }

    return usedGB > storageIncludedGB;
  }, [usedGB, storageIncludedGB]);

  const isNearLimit = useMemo(() => {
    if (!percentageUsed || !isOverLimit) {
      return false;
    }

    return percentageUsed > 80 && !isOverLimit;
  }, [percentageUsed, isOverLimit]);

  // Calculate estimated cost based on tiers
  const tiers = useMemo(() => {
    return defaultProduct?.storageMeteredPrice?.tiers || [];
  }, [defaultProduct]);

  const estimatedCost = useMemo(() => {
    if (!isOverLimit || tiers.length === 0) {
      return 0;
    }

    let totalCost = 0;
    let remainingGB = overageGB;

    for (let i = 0; i < tiers.length; i++) {
      const tier = tiers[i];
      const tierStart = i === 0 ? storageIncludedGB : tiers[i - 1].up_to || 0;
      const tierEnd = tier.up_to || Infinity;
      const pricePerGB = tier.value / 100; // Convert from cents to reais (R$)

      if (usedGB <= tierStart) break;

      const gbInThisTier = Math.min(
        remainingGB,
        Math.max(0, Math.min(usedGB, tierEnd) - tierStart)
      );

      totalCost += gbInThisTier * pricePerGB;
      remainingGB -= gbInThisTier;

      if (remainingGB <= 0) {
        break;
      }
    }

    return totalCost;
  }, [isOverLimit, tiers, usedGB, storageIncludedGB, overageGB]);

  const strong = (chunks: ReactNode) => <strong>{chunks}</strong>;
  const overLimitMessage = t.rich("org.usage.storage.overLimit", { gb: formatDecimal2(overageGB, locale), strong });
  const estimatedCostMessage = t.rich("org.usage.estimatedCost", { cost: formatBRL(estimatedCost, locale), strong });

  const panel = { id: "storage-usage-title", title: t("org.usage.storage.title") };

  if (isLoading) {
    return (
      <UsagePanel {...panel} description={t("org.usage.storage.loadingDescription")}>
        <div className="flex flex-col gap-3" aria-busy="true" aria-label={t("org.ui.loading")}>
          <SkeletonLine className="h-4 w-2/3" />
          <SkeletonLine className="h-1.5 w-full" />
          <SkeletonLine className="h-16 w-full" />
        </div>
      </UsagePanel>
    );
  }

  if (!storageData) {
    return (
      <UsagePanel {...panel}>
        {isError ? (
          <PanelError
            title={t("org.usage.storage.loadError")}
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
    <UsagePanel {...panel} description={t("org.usage.storage.description")}>
      <UsageMeter
        label={t("org.usage.storage.meterLabel")}
        summary={t("org.usage.storage.summary", { used: formatDecimal2(usedGB, locale), included: formatInteger(storageIncludedGB, locale) })}
        percentage={percentageUsed}
        isNearLimit={isNearLimit}
        isOverLimit={isOverLimit}
      />

      <p className="m-0 text-[13px] text-de-ink-muted tabular-nums">
        {t("org.usage.storage.files", { count: storageData.fileCount })}
      </p>

      {isNearLimit && (
        <Callout tone="warning">
          {t("org.usage.storage.nearLimit")}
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
        <PricingNote>{t("org.usage.storage.firstIncluded", { gb: storageIncludedGB })}</PricingNote>
        {tiers.length > 0 ? (
          tiers
            .filter((tier) => Boolean(tier.value))
            .map((tier, index) => {
              const tierStart = index === 0 ? storageIncludedGB : tiers[index - 1].up_to || 0;
              const tierEnd = tier.up_to;
              const pricePerGB = formatBRL(tier.value / 100, locale);

              return (
                <PricingNote key={index}>
                  {tierEnd
                    ? t("org.usage.storage.tierRange", { from: tierStart + 1, to: tierEnd, price: pricePerGB })
                    : t("org.usage.storage.tierOpen", { from: tierStart + 1, price: pricePerGB })}
                </PricingNote>
              );
            })
        ) : (
          <PricingNote>
            {t("org.usage.storage.above", { gb: storageIncludedGB, price: formatBRL(overagePricePerGB, locale) })}
          </PricingNote>
        )}
        <PricingNote className="mt-1">{t("org.usage.billingNote")}</PricingNote>
      </PricingNotes>

      {storageData.lastSyncAt && (
        <p className="m-0 text-xs text-de-ink-subtle">
          {t("org.usage.storage.lastUpdate", { date: new Date(storageData.lastSyncAt).toLocaleString(locale) })}
        </p>
      )}
    </UsagePanel>
  );
}
