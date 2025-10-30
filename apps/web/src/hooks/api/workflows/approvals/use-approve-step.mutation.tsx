import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { ApproveStepDto } from "../../../../types/approval-workflows";
import { toast } from "sonner";

type ApproveStepParams = {
  orgId: string;
  workflowId: string;
  stepId: string;
  data?: ApproveStepDto;
};

type ApproveStepResponse = {
  id: string;
  action: string;
  step: {
    id: string;
    status: string;
  };
  workflow: {
    id: string;
    status: string;
    currentStepOrder: number;
  };
};

export const useApproveStepMutation = () => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation<ApproveStepResponse, Error, ApproveStepParams>({
    mutationFn: async ({ orgId, workflowId, stepId, data = {} }) => {
      const response = await axios.post(
        `/organizations/${orgId}/approval-workflows/${workflowId}/steps/${stepId}/approve`,
        data
      );
      return response.data;
    },
    onSuccess: (_, { orgId }) => {
      // Invalidate all workflow-related queries
      queryClient.invalidateQueries({
        queryKey: ["organizations", orgId, "approval-workflows"],
      });
      queryClient.invalidateQueries({
        queryKey: ["organizations", orgId, "documents"],
      });
      toast.success("Etapa aprovada com sucesso");
    },
    onError: (error) => {
      toast.error(error.message || "Erro ao aprovar etapa");
    },
  });
};
