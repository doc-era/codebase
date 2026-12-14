import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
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
  const t = useTranslations();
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
      toast.success(t("audit.hooks.resolveDone"), {
        description: t("audit.hooks.resolveDoneDescription"),
      });
    },
    onError: (error: unknown) => {
      toast.error(t("audit.hooks.resolveError"), {
        description:
          (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          t("audit.hooks.resolveErrorDescription"),
      });
    },
  });
};

