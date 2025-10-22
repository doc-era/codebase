import { useQuery } from "@tanstack/react-query";
import { usePublicAxios } from "../usePublicAxios";

export interface StripePrice {
  id: string;
  currency: string;
  unit_amount: number;
  recurring: {
    interval: string;
    interval_count: number;
  } | null;
}

export interface PublicProduct {
  id: string;
  name: string;
  description: string;
  slug: string;
  price: number;
  currency: string;
  isAvailable: boolean;
  stripePrice: StripePrice | null;
  storageMeteredPrice: {
    id: string;
    tiers: Array<{
      value: number;
      up_to: number;
    }>;
  } | null;
}

/**
 * Hook to fetch public products for display on landing page
 * Falls back to default values if API is not available or requires auth
 */
export function usePublicProductsQuery() {
  const axiosInstance = usePublicAxios();

  return useQuery<PublicProduct[]>({
    queryKey: ["public", "products"],
    queryFn: async () => {
      const response = await axiosInstance.get<{ products: PublicProduct[] }>(
        `/public/products`
      );

      return response.data.products;
    },
    staleTime: 1000 * 60 * 5, // 5 minutes
    retry: 1, // Only retry once
  });
}
