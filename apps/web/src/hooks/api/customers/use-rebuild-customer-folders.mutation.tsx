import { useMutation } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";

export const useRebuildCustomerFoldersMutation = (organizationId: string) => {
  const axios = useAxios();

  return useMutation<void, Error, void>({
    mutationFn: async () => {
      await axios.post(`/organizations/${organizationId}/customer-settings/rebuild-folders`);
    },
    onSuccess: () => {
      toast.success("Recriação das pastas iniciada. Pode levar alguns instantes.");
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(axiosError.response?.data?.message || "Erro ao recriar as pastas");
    },
  });
};
