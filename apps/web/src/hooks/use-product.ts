import { useSubscriptionQuery } from "./api/organizations/subscriptions/use-subscription.query";

export const useOrganizationProduct = (orgId: string) => {
  const { data: product } = useSubscriptionQuery(orgId);

  return (productSlug: string) =>
    product?.products?.find((product) => product.slug === productSlug);
};
