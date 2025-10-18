import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAdminAxios } from "../../useAdminAxios";
import { Subscription } from "@/types/subscription";
import { toast } from "sonner";

export function useCancelSubscriptionMutation(subscriptionId: string) {
  const adminAxios = useAdminAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const { data } = await adminAxios.post<Subscription>(
        `/admin/subscriptions/${subscriptionId}/cancel`
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["admin", "subscriptions"],
      });
      toast.success("Assinatura cancelada com sucesso");
    },
    onError: (error: unknown) => {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message || "Erro ao cancelar assinatura";
      toast.error(message);
    },
  });
}
