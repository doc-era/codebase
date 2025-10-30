import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";
import { buildSecurityAlertsQueryKey } from "./use-security-alerts.query";

interface ResolveSecurityAlertData {
  alertId: string;
  resolutionNotes: string;
}

interface UseResolveSecurityAlertMutationProps {
  organizationId: string;
}

export const useResolveSecurityAlertMutation = ({
  organizationId,
}: UseResolveSecurityAlertMutationProps) => {
  const axios = useAxios();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: ResolveSecurityAlertData) => {
      const response = await axios.patch(
        `/organizations/${organizationId}/audit/security-alerts/${data.alertId}/resolve`,
        {
          resolutionNotes: data.resolutionNotes,
        }
      );
      return response.data;
    },
    onSuccess: () => {
      // Invalidate security alerts queries to refresh the list
      queryClient.invalidateQueries({
        queryKey: buildSecurityAlertsQueryKey(organizationId, {}),
      });
      toast.success("Alerta resolvido", {
        description: "O alerta de segurança foi marcado como resolvido",
      });
    },
    onError: () => {
      toast.error("Erro ao resolver", {
        description: "Não foi possível resolver o alerta",
      });
    },
  });
};

