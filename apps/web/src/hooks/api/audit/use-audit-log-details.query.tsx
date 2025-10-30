import { useQuery } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { AuditLog } from "@/types/audit";

interface UseAuditLogDetailsQueryProps {
  organizationId: string;
  logId: string | null;
  enabled?: boolean;
}

export const buildAuditLogDetailsQueryKey = (
  organizationId: string,
  logId: string | null
) => ["organizations", organizationId, "audit", "logs", logId];

export const useAuditLogDetailsQuery = ({
  organizationId,
  logId,
  enabled = true,
}: UseAuditLogDetailsQueryProps) => {
  const axios = useAxios();

  return useQuery({
    queryKey: buildAuditLogDetailsQueryKey(organizationId, logId),
    queryFn: async () => {
      if (!logId) {
        throw new Error("Log ID is required");
      }

      const response = await axios.get<AuditLog>(
        `/organizations/${organizationId}/audit/logs/${logId}`
      );
      return response.data;
    },
    enabled: enabled && !!organizationId && !!logId,
  });
};

