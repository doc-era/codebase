import { useCallback, useMemo } from "react";
import { useTranslations } from "next-intl";
import { useSubscriptionQuery } from "./api/organizations/subscriptions/use-subscription.query";

export type OrganizationProductSlugs =
  | "document-intelligence"
  | "gestao-de-documentos"
  | "document-workflows"
  | "document-signer"
  | "customer-management";

/**
 * Whether a product is part of the organization's plan.
 * "loading" and "error" mean we don't know yet: never show the "not active"
 * or upsell state for them.
 */
export type ProductStatus = "loading" | "active" | "inactive" | "error";

/** Copy for when the subscription couldn't be loaded (pair with InlineError/PanelError). */
export const useProductsErrorMessage = () => useTranslations()("common.ui.productsError.message");

export const useOrganizationProducts = (orgId: string) => {
  const { data, isError, refetch, isRefetching } = useSubscriptionQuery(orgId);

  const slugs = useMemo(() => new Set((data?.products ?? []).map((product) => product.slug)), [data]);
  // Cached data wins over a failed background refetch: the last known plan is still the best answer.
  const failed = isError && !data;

  const productStatus = useCallback(
    (productSlug: OrganizationProductSlugs): ProductStatus => {
      if (data) return slugs.has(productSlug) ? "active" : "inactive";
      return failed ? "error" : "loading";
    },
    [data, slugs, failed]
  );

  /** True only when the product is known to be active (false while loading or on error). */
  const hasProduct = useCallback(
    (productSlug: OrganizationProductSlugs) => productStatus(productSlug) === "active",
    [productStatus]
  );

  return {
    hasProduct,
    productStatus,
    isLoading: !data && !failed,
    isError: failed,
    refetch,
    isRefetching,
  };
};

/**
 * @deprecated Returns false while loading and on error, so it can't tell
 * "not active" from "unknown". Use `useOrganizationProducts` and `productStatus`.
 */
export const useOrganizationProduct = (orgId: string) => useOrganizationProducts(orgId).hasProduct;
