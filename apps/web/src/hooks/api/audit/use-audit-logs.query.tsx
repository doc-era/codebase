import { useQuery } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { AuditLogsResponse, AuditLogFilters } from "@/types/audit";

interface UseAuditLogsQueryProps extends AuditLogFilters {
  organizationId: string;
  enabled?: boolean;
}

export const buildAuditLogsQueryKey = (
  organizationId: string,
  filters: AuditLogFilters
) => ["organizations", organizationId, "audit", "logs", filters];

export const useAuditLogsQuery = ({
  organizationId,
  enabled = true,
  ...filters
}: UseAuditLogsQueryProps) => {
  const axios = useAxios();

  return useQuery({
    queryKey: buildAuditLogsQueryKey(organizationId, filters),
    queryFn: async () => {
      const params: Record<string, string> = {};

      if (filters.dateFrom) {
        params.dateFrom = filters.dateFrom.toISOString();
      }
      if (filters.dateTo) {
        params.dateTo = filters.dateTo.toISOString();
      }
      if (filters.action) {
        params.action = filters.action;
      }
      if (filters.resourceType) {
        params.resourceType = filters.resourceType;
      }
      if (filters.memberId) {
        params.memberId = filters.memberId;
      }
      if (filters.severity) {
        params.severity = filters.severity;
      }
      if (filters.limit) {
        params.limit = filters.limit.toString();
      }
      if (filters.offset) {
        params.offset = filters.offset.toString();
      }

      const response = await axios.get<AuditLogsResponse>(
        `/organizations/${organizationId}/audit/logs`,
        { params }
      );
      return response.data;
    },
    enabled: enabled && !!organizationId,
  });
};

