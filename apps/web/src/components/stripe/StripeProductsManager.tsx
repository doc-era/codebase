"use client";

import { useState } from "react";
import { useAvailableProductsQuery } from "@/hooks/api/stripe/use-available-products.query";
import { useUpdateSubscriptionProductsMutation } from "@/hooks/api/stripe/use-update-subscription-products.mutation";
import { useSubscriptionQuery } from "@/hooks/api/organizations/subscriptions/use-subscription.query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PanelError } from "@/components/de";
import { Check, Plus, X, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { usePermissions } from "../../hooks/use-permissions";

type Props = {
  orgId: string;
};
export const StripeProductsManager = ({ orgId }: Props) => {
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

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-[200px] w-full" />
        <Skeleton className="h-[200px] w-full" />
        <Skeleton className="h-[200px] w-full" />
      </div>
    );
  }

  if (loadFailed) {
    return (
      <Card>
        <PanelError
          title="Não foi possível carregar os produtos"
          onRetry={retryLoad}
          retrying={productsQuery.isRefetching || subscriptionQuery.isRefetching}
        />
      </Card>
    );
  }

  if (!products || products.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Produtos Disponíveis</CardTitle>
          <CardDescription>
            Nenhum produto disponível no momento
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold">Produtos Disponíveis</h2>
        <p className="text-muted-foreground">
          Adicione ou remova produtos da sua assinatura
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {products.map((product) => {
          const isActive = activeProductIds.has(product.id);
          const isLoading = loadingProductId === product.id;

          return (
            <Card
              key={product.id}
              padding="none"
              className="relative gap-4 py-6"
            >
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <CardTitle className="text-xl leading-tight">{product.name}</CardTitle>
                    {product.stripePrice && (
                      <div className="mt-2">
                        {product.storageMeteredPrice?.tiers &&
                          product.storageMeteredPrice.tiers.length > 0 && (
                            <span className="text-xs text-muted-foreground block mb-1">
                              Preço Base:
                            </span>
                          )}
                        <span className="text-2xl font-bold">
                          {formatPrice(
                            product.price,
                            product.stripePrice.currency
                          )}
                        </span>
                        {product.stripePrice.recurring && (
                          <span className="text-muted-foreground">
                            /
                            {product.stripePrice.recurring.interval === "month"
                              ? "mês"
                              : "ano"}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  {isActive && (
                    <Badge variant="default" className="shrink-0">
                      <Check className="mr-1 h-3 w-3" />
                      Ativo
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col">
                <p className="text-sm text-muted-foreground mb-4">
                  {product.description}
                </p>
                {/* Tiered Pricing Info */}
                {product.storageMeteredPrice?.tiers &&
                  product.storageMeteredPrice.tiers.length > 0 && (
                    <div className="rounded-lg bg-muted p-3 text-xs space-y-2 mb-4">
                      <p className="font-medium">Preço Variável por Uso:</p>
                      <div className="space-y-1">
                        {(() => {
                          const tiers = product.storageMeteredPrice.tiers;
                          const baseIncluded = getBaseIncluded(tiers);
                          const unit = getUnitName(product.slug);

                          return (
                            <>
                              {baseIncluded > 0 && (
                                <p className="text-muted-foreground">
                                  • Primeiros {baseIncluded} {unit}: Inclusos no
                                  plano
                                </p>
                              )}
                              {tiers
                                .filter((tier) => tier.value > 0)
                                .map((tier, index) => {
                                  const tierStart =
                                    index === 0 && baseIncluded === 0
                                      ? 0
                                      : (index > 0
                                          ? tiers[index - 1].up_to
                                          : baseIncluded) || 0;
                                  const tierEnd = tier.up_to;
                                  const pricePerUnit = (
                                    tier.value / 100
                                  ).toFixed(2);

                                  return (
                                    <p
                                      key={index}
                                      className="text-muted-foreground"
                                    >
                                      • {tierStart + 1} a{" "}
                                      {tierEnd ? `${tierEnd}` : "∞"} {unit}: R${" "}
                                      {pricePerUnit}/
                                      {unit === "páginas"
                                        ? "página"
                                        : unit === "GB"
                                          ? "GB"
                                          : "unidade"}
                                    </p>
                                  );
                                })}
                            </>
                          );
                        })()}
                      </div>
                    </div>
                  )}
                <Button
                  onClick={() => handleToggleProduct(product.id, isActive)}
                  disabled={
                    isLoading ||
                    product.slug === "gestao-de-documentos" ||
                    !hasBillingManage
                  }
                  variant={isActive ? "outline" : "default"}
                  className="mt-auto w-full"
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Processando...
                    </>
                  ) : product.slug === "gestao-de-documentos" ? (
                    <>Não pode ser removido</>
                  ) : isActive ? (
                    <>
                      <X className="mr-2 h-4 w-4" />
                      Remover
                    </>
                  ) : (
                    <>
                      <Plus className="mr-2 h-4 w-4" />
                      Adicionar
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
};
