import { useQuery } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";

export type ProductFile = {
  id: string;
  url: string;
  isPrimary: boolean;
  fileOrder: number;
  originalFilename?: string;
  mimeType: string;
  size: number;
};

export type Product = {
  id: string;
  shopeeItemId: string;
  shopeeShopId: string;
  productName: string;
  priceMin: number;
  priceMax: number;
  productLink?: string;
  shopeeMetadata: Record<string, unknown>;
  files: ProductFile[];
  createdAt: Date;
  updatedAt: Date;
};

export function useGetProduct(productId: string) {
  const axios = useAxios();

  return useQuery({
    queryKey: ["product", productId],
    queryFn: async (): Promise<Product> => {
      const response = await axios.get(`/products/${productId}`);
      return response.data;
    },
    enabled: !!productId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: (failureCount, error: { response?: { status?: number } }) => {
      // Don't retry on 404 or 403 errors
      if (error?.response?.status === 404 || error?.response?.status === 403) {
        return false;
      }
      return failureCount < 3;
    },
  });
}
