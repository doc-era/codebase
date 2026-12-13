import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { Subscription, AddProductDto } from "@/types/subscription";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

export function useAddProductMutation(orgId: string) {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation({
    mutationFn: async (dto: AddProductDto) => {
      const { data } = await axios.post<Subscription>(
        `/organizations/${orgId}/subscription/products`,
        dto
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["organizations", orgId, "subscription"],
      });
      toast.success(t("billing.hooks.productAdded"));
    },
    onError: (error: unknown) => {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message || t("billing.hooks.productAddError");
      toast.error(message);
    },
  });
}
