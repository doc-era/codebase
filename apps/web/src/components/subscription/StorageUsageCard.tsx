"use client";

import { useStorageUsageQuery } from "@/hooks/api/organizations/storage/use-storage-usage.query";
import { PanelError } from "@/components/de";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { HardDrive, AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAvailableProductsQuery } from "../../hooks/api/stripe/use-available-products.query";
import { useMemo } from "react";

interface StorageUsageCardProps {
  orgId: string;
}

export function StorageUsageCard({ orgId }: StorageUsageCardProps) {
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

    return totalCost.toFixed(2);
  }, [isOverLimit, tiers, usedGB, storageIncludedGB, overageGB]);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HardDrive className="h-5 w-5" />
            Uso de Armazenamento
          </CardTitle>
          <CardDescription>
            Carregando dados de armazenamento...
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!storageData) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HardDrive className="h-5 w-5" />
            Uso de Armazenamento
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isError ? (
            <PanelError title="Não foi possível carregar o uso de armazenamento" onRetry={refetch} retrying={isRefetching} className="py-4" />
          ) : (
            <p className="text-muted-foreground">Nenhum dado disponível</p>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <HardDrive className="h-5 w-5" />
          Uso de Armazenamento
        </CardTitle>
        <CardDescription>
          Acompanhe o uso de armazenamento da sua organização
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Storage Usage Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">
              {usedGB.toFixed(2)} GB de {storageIncludedGB} GB inclusos
            </span>
            <span className="font-medium">{percentageUsed.toFixed(0)}%</span>
          </div>
          <Progress
            value={Math.min(percentageUsed, 100)}
            className={
              isOverLimit ? "bg-de-danger-soft" : isNearLimit ? "bg-de-warning-soft" : ""
            }
          />
        </div>

        {/* File Count */}
        <div className="text-sm text-muted-foreground">
          {storageData.fileCount.toLocaleString()} arquivo
          {storageData.fileCount !== 1 ? "s" : ""} armazenado
          {storageData.fileCount !== 1 ? "s" : ""}
        </div>

        {/* Near Limit Warning */}
        {isNearLimit && (
          <Alert className="border-de-warning bg-de-warning-soft">
            <AlertCircle className="h-4 w-4 text-de-warning" />
            <AlertDescription className="text-de-warning">
              Você está próximo do limite de armazenamento incluído. Considere
              limpar arquivos antigos ou esteja ciente de que cobranças
              adicionais podem ser aplicadas.
            </AlertDescription>
          </Alert>
        )}

        {/* Overage Alert */}
        {isOverLimit && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Você ultrapassou o limite de armazenamento em{" "}
              <span className="font-semibold">{overageGB.toFixed(2)} GB</span>.
              <br />
              Custo estimado de excedente este período:{" "}
              <span className="font-semibold">R$ {estimatedCost}</span>
            </AlertDescription>
          </Alert>
        )}

        {/* Pricing Info */}
        <div className="rounded-lg bg-muted p-3 text-xs space-y-2">
          <p className="font-medium">Informações de Cobrança:</p>
          <div className="space-y-1">
            <p className="text-muted-foreground">
              • Primeiros {storageIncludedGB} GB: Inclusos no plano
            </p>
            {tiers.length > 0 ? (
              <>
                {tiers
                  .filter((tier) => Boolean(tier.value))
                  .map((tier, index) => {
                    const tierStart =
                      index === 0
                        ? storageIncludedGB
                        : tiers[index - 1].up_to || 0;
                    const tierEnd = tier.up_to;
                    const pricePerGB = (tier.value / 100).toFixed(2);

                    return (
                      <p key={index} className="text-muted-foreground">
                        • {tierStart + 1} GB a {tierEnd ? `${tierEnd} GB` : "∞"}
                        : R$ {pricePerGB}/GB
                      </p>
                    );
                  })}
              </>
            ) : (
              <p className="text-muted-foreground">
                • Acima de {storageIncludedGB} GB: R${" "}
                {overagePricePerGB.toFixed(2)}/GB
              </p>
            )}
            <p className="text-muted-foreground mt-2">
              • A cobrança é calculada ao final do período de faturamento
            </p>
          </div>
        </div>

        {/* Last Sync */}
        {storageData.lastSyncAt && (
          <p className="text-xs text-muted-foreground">
            Última atualização:{" "}
            {new Date(storageData.lastSyncAt).toLocaleString("pt-BR")}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
