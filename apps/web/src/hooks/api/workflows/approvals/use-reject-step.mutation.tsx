import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { useToast } from "../../../use-toast";
import { RejectStepDto } from "../../../../types/approval-workflows";

type RejectStepParams = {
  orgId: string;
  workflowId: string;
  stepId: string;
  data: RejectStepDto;
};

type RejectStepResponse = {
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

export const useRejectStepMutation = () => {
  const axios = useAxios();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation<RejectStepResponse, Error, RejectStepParams>({
    mutationFn: async ({ orgId, workflowId, stepId, data }) => {
      const response = await axios.post(
        `/organizations/${orgId}/approval-workflows/${workflowId}/steps/${stepId}/reject`,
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
      toast({
        title: "Sucesso",
        description: "Etapa rejeitada com sucesso",
      });
    },
    onError: (error) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao rejeitar etapa",
        variant: "destructive",
      });
    },
  });
};
