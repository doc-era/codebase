"use client";

import { usePublicProductsQuery } from "@/hooks/api/public/use-public-products.query";
import { LandingPricing } from "./landing-pricing";

/** Used only when the server could not fetch the products: retries from the browser. */
export function LandingPricingFallback() {
  const { data: products } = usePublicProductsQuery();
  return <LandingPricing products={products} />;
}
