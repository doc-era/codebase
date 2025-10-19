export interface Product {
  id: string;
  name: string;
  description: string;
  slug: string;
  price: number;
  currency: string;
  isAvailable: boolean;
  stripeProductId?: string | null;
  stripePriceId?: string | null;
  storageMeteredPriceId?: string | null;
  stripePrice?: {
    id: string;
    amount: number;
    currency: string;
    interval: string;
    intervalCount: number;
  };
  storageMeteredPrice?: {
    id: string;
    tiers?: {
      value: number;
      up_to: number | null;
    }[];
  };
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductDto {
  name: string;
  description: string;
  slug: string;
  price: number;
  currency?: string;
  isAvailable?: boolean;
}

export interface UpdateProductDto {
  name?: string;
  description?: string;
  slug?: string;
  price?: number;
  currency?: string;
  isAvailable?: boolean;
}

export interface ListProductsResponse {
  products: Product[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
