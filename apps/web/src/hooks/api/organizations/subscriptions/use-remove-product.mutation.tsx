import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { Subscription } from "@/types/subscription";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

export function useRemoveProductMutation(orgId: string) {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();
  return useMutation({
    mutationFn: async (productId: string) => {
      const response = await axios.delete<Subscription>(
        `/organizations/${orgId}/subscription/products/${productId}`
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", orgId, "subscription"],
      });
      toast.success(t("billing.hooks.productRemoved"));
    },
    onError: (error: unknown) => {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message || t("billing.hooks.productRemoveError");
      toast.error(message);
    },
  });
}
