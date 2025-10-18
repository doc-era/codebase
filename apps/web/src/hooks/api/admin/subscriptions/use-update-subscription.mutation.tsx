import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAdminAxios } from "../../useAdminAxios";
import { Subscription, UpdateSubscriptionDto } from "@/types/subscription";
import { toast } from "sonner";

export function useUpdateSubscriptionMutation(subscriptionId: string) {
  const adminAxios = useAdminAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (dto: UpdateSubscriptionDto) => {
      const { data } = await adminAxios.put<Subscription>(
        `/admin/subscriptions/${subscriptionId}`,
        dto
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["admin", "subscriptions"],
      });
      toast.success("Assinatura atualizada com sucesso");
    },
    onError: (error: unknown) => {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message || "Erro ao atualizar assinatura";
      toast.error(message);
    },
  });
}
