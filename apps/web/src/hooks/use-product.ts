import { useSubscriptionQuery } from "./api/organizations/subscriptions/use-subscription.query";

export type OrganizationProductSlugs =
  | "document-intelligence"
  | "gestao-de-documentos"
  | "document-workflows"
  | "document-signer";

export const useOrganizationProduct = (orgId: string) => {
  const { data: product } = useSubscriptionQuery(orgId);

  console.log(product);
  return (productSlug: OrganizationProductSlugs) =>
    Boolean(product?.products?.find((product) => product.slug === productSlug));
};
