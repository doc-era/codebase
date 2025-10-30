import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "../../useAxios";
import { toast } from "sonner";
import {
  ApprovalWorkflow,
  InitiateApprovalWorkflowDto,
} from "../../../../types/approval-workflows";

type InitiateWorkflowParams = {
  orgId: string;
  documentId: string;
  data: InitiateApprovalWorkflowDto;
};

export const useInitiateWorkflowMutation = () => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation<ApprovalWorkflow, Error, InitiateWorkflowParams>({
    mutationFn: async ({ orgId, documentId, data }) => {
      const response = await axios.post(
        `/organizations/${orgId}/documents/${documentId}/approval-workflows`,
        data
      );
      return response.data;
    },
    onSuccess: (_, { orgId, documentId }) => {
      queryClient.invalidateQueries({
        queryKey: [
          "organizations",
          orgId,
          "documents",
          documentId,
          "approval-workflows",
        ],
      });
      queryClient.invalidateQueries({
        queryKey: ["organizations", orgId, "approval-workflows", "pending"],
      });
      toast.success("Workflow de aprovação iniciado com sucesso");
    },
    onError: (error) => {
      toast.error(error.message || "Erro ao iniciar workflow de aprovação");
    },
  });
};
