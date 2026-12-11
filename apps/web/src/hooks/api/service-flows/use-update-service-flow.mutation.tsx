import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";
import { ServiceFlow } from "./use-service-flows-list.query";

type UpdateServiceFlowData = {
  name?: string;
  description?: string;
  isActive?: boolean;
  folderTemplate?: string[];
};

interface UseUpdateServiceFlowMutationProps {
  organizationId: string;
  serviceFlowId: string;
}

export const useUpdateServiceFlowMutation = ({
  organizationId,
  serviceFlowId,
}: UseUpdateServiceFlowMutationProps) => {
  const t = useTranslations();
  const queryClient = useQueryClient();
  const axios = useAxios();

  return useMutation<ServiceFlow, Error, UpdateServiceFlowData>({
    mutationFn: async (data: UpdateServiceFlowData) => {
      const response = await axios.put<ServiceFlow>(
        `/organizations/${organizationId}/customers/service-flows/${serviceFlowId}`,
        data
      );
      return response.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["service-flows", "list", organizationId],
      });
      queryClient.invalidateQueries({
        queryKey: ["service-flows", "detail", organizationId, serviceFlowId],
      });
      toast.success(t("customers.serviceFlows.toast.updated"));
    },
    onError: (error: unknown) => {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || t("customers.serviceFlows.toast.updateError")
      );
    },
  });
};

