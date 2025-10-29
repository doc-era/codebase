import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { useToast } from "../../../use-toast";

type CancelWorkflowParams = {
  orgId: string;
  workflowId: string;
};

type CancelWorkflowResponse = {
  id: string;
  status: string;
};

export const useCancelWorkflowMutation = () => {
  const axios = useAxios();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation<CancelWorkflowResponse, Error, CancelWorkflowParams>({
    mutationFn: async ({ orgId, workflowId }) => {
      const response = await axios.post(
        `/organizations/${orgId}/approval-workflows/${workflowId}/cancel`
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
        description: "Workflow cancelado com sucesso",
      });
    },
    onError: (error) => {
      toast({
        title: "Erro",
        description: error.message || "Erro ao cancelar workflow",
        variant: "destructive",
      });
    },
  });
};
