import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

export interface StripePrice {
  id: string;
  currency: string;
  unit_amount: number;
  recurring: {
    interval: string;
    interval_count: number;
  } | null;
}

export interface AvailableProduct {
  id: string;
  name: string;
  description: string;
  slug: string;
  price: number;
  currency: string;
  isAvailable: boolean;
  stripeProductId: string | null;
  stripePriceId: string | null;
  stripePrice: StripePrice | null;
  storageMeteredPrice: {
    id: string;
    tiers: {
      value: number;
      up_to: number;
    }[];
  } | null;
  storageMeteredPriceId: string | null;
}

export function useAvailableProductsQuery(orgId?: string) {
  const axios = useAxios();

  return useQuery({
    queryKey: ["organizations", orgId, "stripe", "products"],
    queryFn: async () => {
      const response = await axios.get<{ products: AvailableProduct[] }>(
        `/organizations/${orgId}/stripe/products`
      );
      return response.data.products;
    },
    enabled: !!orgId,
  });
}
