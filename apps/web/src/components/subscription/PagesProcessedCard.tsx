"use client";

import { useOcrUsageQuery } from "@/hooks/api/organizations/ocr/use-ocr-usage.query";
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
import { FileText, AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAvailableProductsQuery } from "../../hooks/api/stripe/use-available-products.query";
import { useMemo } from "react";
import { PRODUCTS_ERROR_MESSAGE, useOrganizationProducts } from "../../hooks/use-product";

interface PagesProcessedCardProps {
  orgId: string;
}

export function PagesProcessedCard({ orgId }: PagesProcessedCardProps) {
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

    return totalCost.toFixed(2);
  }, [isOverLimit, tiers, usedPages, pagesIncluded, overagePages]);

  // Don't show card if product is not active
  if (documentIntelligenceStatus === "inactive") {
    return null;
  }

  // The plan failed to load: say so rather than hiding the card as if the product were off.
  if (documentIntelligenceStatus === "error") {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Páginas Processadas
          </CardTitle>
        </CardHeader>
        <CardContent>
          <PanelError
            title="Não foi possível verificar o seu plano"
            onRetry={() => retryProducts()}
            retrying={isRetryingProducts}
            className="py-4"
          >
            {PRODUCTS_ERROR_MESSAGE}
          </PanelError>
        </CardContent>
      </Card>
    );
  }

  if (documentIntelligenceStatus === "loading" || isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Páginas Processadas
          </CardTitle>
          <CardDescription>
            Carregando dados de processamento...
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!ocrData) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Páginas Processadas
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isError ? (
            <PanelError title="Não foi possível carregar as páginas processadas" onRetry={refetch} retrying={isRefetching} className="py-4" />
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
          <FileText className="h-5 w-5" />
          Páginas Processadas
        </CardTitle>
        <CardDescription>
          Acompanhe o uso de processamento OCR da sua organização
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Pages Usage Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">
              {usedPages.toLocaleString()} de {pagesIncluded.toLocaleString()}{" "}
              páginas inclusas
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

        {/* Document Count */}
        <div className="text-sm text-muted-foreground">
          {ocrData.documentCount.toLocaleString()} documento
          {ocrData.documentCount !== 1 ? "s" : ""} processado
          {ocrData.documentCount !== 1 ? "s" : ""}
        </div>

        {/* Near Limit Warning */}
        {isNearLimit && (
          <Alert className="border-de-warning bg-de-warning-soft">
            <AlertCircle className="h-4 w-4 text-de-warning" />
            <AlertDescription className="text-de-warning">
              Você está próximo do limite de páginas incluídas. Considere
              revisar seu uso ou esteja ciente de que cobranças adicionais podem
              ser aplicadas.
            </AlertDescription>
          </Alert>
        )}

        {/* Overage Alert */}
        {isOverLimit && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              Você ultrapassou o limite de páginas em{" "}
              <span className="font-semibold">
                {overagePages.toLocaleString()} páginas
              </span>
              .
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
              • Primeiras {pagesIncluded.toLocaleString()} páginas: Inclusas no
              plano
            </p>
            {tiers.length > 0 ? (
              <>
                {tiers
                  .filter((tier) => Boolean(tier.value))
                  .map((tier, index) => {
                    const tierStart =
                      index === 0 ? pagesIncluded : tiers[index - 1].up_to || 0;
                    const tierEnd = tier.up_to;
                    const pricePerPage = (tier.value / 100).toFixed(2);

                    return (
                      <p key={index} className="text-muted-foreground">
                        • {tierStart + 1} a{" "}
                        {tierEnd ? `${tierEnd.toLocaleString()} páginas` : "∞"}:
                        R$ {pricePerPage}/página
                      </p>
                    );
                  })}
              </>
            ) : (
              <p className="text-muted-foreground">
                • Acima de {pagesIncluded.toLocaleString()} páginas: R${" "}
                {overagePricePerPage.toFixed(2)}/página
              </p>
            )}
            <p className="text-muted-foreground mt-2">
              • A cobrança é calculada ao final do período de faturamento
            </p>
          </div>
        </div>

        {/* Last Processed */}
        {ocrData.lastProcessedAt && (
          <p className="text-xs text-muted-foreground">
            Último processamento:{" "}
            {new Date(ocrData.lastProcessedAt).toLocaleString("pt-BR")}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
