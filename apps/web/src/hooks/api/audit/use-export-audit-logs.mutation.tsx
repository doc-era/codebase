import { useMutation } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { AuditLogFilters } from "@/types/audit";

interface ExportAuditLogsData {
  filters: AuditLogFilters;
  format: "json" | "csv";
}

interface ExportAuditLogsResponse {
  data: string;
  hash: string;
}

interface UseExportAuditLogsMutationProps {
  organizationId: string;
}

export const useExportAuditLogsMutation = ({
  organizationId,
}: UseExportAuditLogsMutationProps) => {
  const t = useTranslations();
  const axios = useAxios();

  return useMutation({
    mutationFn: async (data: ExportAuditLogsData) => {
      const response = await axios.post<ExportAuditLogsResponse>(
        `/organizations/${organizationId}/audit/logs/export`,
        {
          dateFrom: data.filters.dateFrom?.toISOString(),
          dateTo: data.filters.dateTo?.toISOString(),
          action: data.filters.action,
          resourceType: data.filters.resourceType,
          memberId: data.filters.memberId,
          severity: data.filters.severity,
          format: data.format,
        }
      );
      return response.data;
    },
    onSuccess: (result, variables) => {
      // Create download link
      const blob = new Blob(
        [
          variables.format === "json"
            ? JSON.stringify(result.data, null, 2)
            : result.data,
        ],
        {
          type:
            variables.format === "json" ? "application/json" : "text/csv",
        }
      );
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `audit-logs-${new Date().toISOString()}.${variables.format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast.success(t("audit.hooks.exportDone"), {
        description: t("audit.hooks.exportDoneDescription", { format: variables.format.toUpperCase() }),
      });
    },
    onError: (error: unknown) => {
      toast.error(t("audit.hooks.exportError"), {
        description:
          (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          t("audit.hooks.exportErrorDescription"),
      });
    },
  });
};

