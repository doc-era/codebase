"use client";

import { InlineError } from "@/components/de";
import { usePublicProductsQuery } from "@/hooks/api/public/use-public-products.query";
import { LandingPricing } from "./landing-pricing";

/** Used only when the server could not fetch the products: retries from the browser. */
export function LandingPricingFallback() {
  const { data: products, isError, refetch, isRefetching } = usePublicProductsQuery();
  return (
    <div className="flex flex-col gap-4">
      {isError && !products && (
        <InlineError onRetry={refetch} retrying={isRefetching}>
          Não foi possível carregar os preços.
        </InlineError>
      )}
      <LandingPricing products={products} />
    </div>
  );
}
