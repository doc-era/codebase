import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { toast } from "sonner";
import { useAxios } from "../useAxios";
import { buildCustomerPortalAccessQueryKey } from "./use-customer-portal-access.query";

export const useRevokePortalAccess = (organizationId: string, customerId: string) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<void, Error, void>({
    mutationFn: async () => {
      await axios.delete(`/organizations/${organizationId}/customers/${customerId}/portal-access`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: buildCustomerPortalAccessQueryKey(organizationId, customerId),
      });
      toast.success("Acesso ao portal revogado");
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(axiosError.response?.data?.message || "Erro ao revogar o acesso");
    },
  });
};
