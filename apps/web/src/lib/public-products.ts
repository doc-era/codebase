import { env } from "next-runtime-env";
import type { PublicProduct } from "@/hooks/api/public/use-public-products.query";

/** How long the landing page reuses the fetched product list (seconds). */
const PRODUCTS_REVALIDATE_SECONDS = 300;

/**
 * Fetch the public product list on the server (cached for a few minutes).
 * Returns null when the API can't be reached so the page can fall back to a
 * client-side fetch instead of failing to render.
 */
export async function fetchPublicProducts(): Promise<PublicProduct[] | null> {
  const apiUrl = env("NEXT_PUBLIC_API_URL") || "http://localhost:3001";
  try {
    const response = await fetch(`${apiUrl}/public/products`, {
      next: { revalidate: PRODUCTS_REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { products: PublicProduct[] };
    return data.products;
  } catch (error) {
    console.error("Failed to fetch public products:", error);
    return null;
  }
}
