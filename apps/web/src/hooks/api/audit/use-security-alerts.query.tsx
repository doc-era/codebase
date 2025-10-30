import { useQuery } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import {
  SecurityAlertsResponse,
  SecurityAlertFilters,
} from "@/types/audit";

interface UseSecurityAlertsQueryProps extends SecurityAlertFilters {
  organizationId: string;
  enabled?: boolean;
}

export const buildSecurityAlertsQueryKey = (
  organizationId: string,
  filters: SecurityAlertFilters
) => ["organizations", organizationId, "audit", "security-alerts", filters];

export const useSecurityAlertsQuery = ({
  organizationId,
  enabled = true,
  ...filters
}: UseSecurityAlertsQueryProps) => {
  const axios = useAxios();

  return useQuery({
    queryKey: buildSecurityAlertsQueryKey(organizationId, filters),
    queryFn: async () => {
      const params: Record<string, string> = {};

      if (filters.alertType) {
        params.alertType = filters.alertType;
      }
      if (filters.severity) {
        params.severity = filters.severity;
      }
      if (filters.resolved !== undefined) {
        params.resolved = filters.resolved.toString();
      }
      if (filters.limit) {
        params.limit = filters.limit.toString();
      }
      if (filters.offset) {
        params.offset = filters.offset.toString();
      }

      const response = await axios.get<SecurityAlertsResponse>(
        `/organizations/${organizationId}/audit/security-alerts`,
        { params }
      );
      return response.data;
    },
    enabled: enabled && !!organizationId,
  });
};

