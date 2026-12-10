import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { AxiosError } from "axios";
import { ServiceFlow } from "./use-service-flows-list.query";

type CreateServiceFlowData = {
  name: string;
  description?: string;
  isActive?: boolean;
  folderTemplate?: string[];
};

interface UseCreateServiceFlowMutationProps {
  organizationId: string;
}

export const useCreateServiceFlowMutation = ({
  organizationId,
}: UseCreateServiceFlowMutationProps) => {
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<ServiceFlow, Error, CreateServiceFlowData>({
    mutationFn: async (data: CreateServiceFlowData) => {
      const response = await axios.post<ServiceFlow>(
        `/organizations/${organizationId}/customers/service-flows`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["service-flows", "list", organizationId],
      });
      toast.success("Fluxo de serviço criado com sucesso");
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || "Erro ao criar fluxo de serviço"
      );
    },
  });
};

