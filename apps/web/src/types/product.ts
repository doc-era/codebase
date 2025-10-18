export interface Product {
  id: string;
  name: string;
  description: string;
  slug: string;
  price: number;
  currency: string;
  isAvailable: boolean;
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
