"use client";

import { useStorageUsageQuery } from "@/hooks/api/organizations/storage/use-storage-usage.query";
import { Callout, PanelError, SkeletonLine } from "@/components/de";
import { PricingNote, PricingNotes, UsageMeter, UsagePanel } from "./UsagePanel";
import { useAvailableProductsQuery } from "../../hooks/api/stripe/use-available-products.query";
import { useMemo } from "react";
import { useLocale } from "next-intl";
import { formatBRL, formatDecimal2, formatInteger } from "@/lib/format";

interface StorageUsageCardProps {
  orgId: string;
}

export function StorageUsageCard({ orgId }: StorageUsageCardProps) {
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

  const panel = { id: "storage-usage-title", title: "Uso de armazenamento" };

  if (isLoading) {
    return (
      <UsagePanel {...panel} description="Carregando dados de armazenamento…">
        <div className="flex flex-col gap-3" aria-busy="true" aria-label="Carregando">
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
            title="Não foi possível carregar o uso de armazenamento"
            onRetry={refetch}
            retrying={isRefetching}
            className="py-4"
          />
        ) : (
          <p className="m-0 text-[13px] text-de-ink-muted">Nenhum dado disponível</p>
        )}
      </UsagePanel>
    );
  }

  return (
    <UsagePanel {...panel} description="Acompanhe o uso de armazenamento da sua organização.">
      <UsageMeter
        label="Armazenamento usado"
        summary={`${formatDecimal2(usedGB, locale)} GB de ${formatInteger(storageIncludedGB, locale)} GB inclusos`}
        percentage={percentageUsed}
        isNearLimit={isNearLimit}
        isOverLimit={isOverLimit}
      />

      <p className="m-0 text-[13px] text-de-ink-muted tabular-nums">
        {storageData.fileCount.toLocaleString()} arquivo
        {storageData.fileCount !== 1 ? "s" : ""} armazenado
        {storageData.fileCount !== 1 ? "s" : ""}
      </p>

      {isNearLimit && (
        <Callout tone="warning">
          Você está próximo do limite de armazenamento incluído. Considere limpar arquivos antigos ou esteja ciente de
          que cobranças adicionais podem ser aplicadas.
        </Callout>
      )}

      {isOverLimit && (
        <Callout tone="danger">
          Você ultrapassou o limite de armazenamento em <strong>{formatDecimal2(overageGB, locale)} GB</strong>.
          <br />
          Custo estimado de excedente este período: <strong>{formatBRL(estimatedCost, locale)}</strong>
        </Callout>
      )}

      <PricingNotes title="Informações de cobrança">
        <PricingNote>Primeiros {storageIncludedGB} GB: Inclusos no plano</PricingNote>
        {tiers.length > 0 ? (
          tiers
            .filter((tier) => Boolean(tier.value))
            .map((tier, index) => {
              const tierStart = index === 0 ? storageIncludedGB : tiers[index - 1].up_to || 0;
              const tierEnd = tier.up_to;
              const pricePerGB = formatBRL(tier.value / 100, locale);

              return (
                <PricingNote key={index}>
                  {tierStart + 1} GB a {tierEnd ? `${tierEnd} GB` : "∞"}: {pricePerGB}/GB
                </PricingNote>
              );
            })
        ) : (
          <PricingNote>
            Acima de {storageIncludedGB} GB: {formatBRL(overagePricePerGB, locale)}/GB
          </PricingNote>
        )}
        <PricingNote className="mt-1">A cobrança é calculada ao final do período de faturamento</PricingNote>
      </PricingNotes>

      {storageData.lastSyncAt && (
        <p className="m-0 text-xs text-de-ink-subtle">
          Última atualização: {new Date(storageData.lastSyncAt).toLocaleString("pt-BR")}
        </p>
      )}
    </UsagePanel>
  );
}
