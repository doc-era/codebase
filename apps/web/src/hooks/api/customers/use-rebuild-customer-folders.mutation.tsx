import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";
import { invalidateCustomerFolderQueries } from "./use-customer-settings.query";

export const useRebuildCustomerFoldersMutation = (organizationId: string) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<void, Error, void>({
    mutationFn: async () => {
      await axios.post(`/organizations/${organizationId}/customer-settings/rebuild-folders`);
    },
    onSuccess: () => {
      // The rebuild runs in the background; this picks up what is already done
      invalidateCustomerFolderQueries(queryClient, organizationId);
      toast.success("Recriação das pastas iniciada. Pode levar alguns instantes.");
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(axiosError.response?.data?.message || "Erro ao recriar as pastas");
    },
  });
};
