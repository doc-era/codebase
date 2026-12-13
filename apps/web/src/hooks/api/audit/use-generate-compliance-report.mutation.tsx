import { useMutation } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

type ComplianceReportType = "lgpd" | "iso27001" | "soc2";

interface GenerateComplianceReportData {
  standard: ComplianceReportType;
  dateFrom: Date;
  dateTo: Date;
  targetUserId?: string;
}

interface UseGenerateComplianceReportMutationProps {
  organizationId: string;
}

export const useGenerateComplianceReportMutation = ({
  organizationId,
}: UseGenerateComplianceReportMutationProps) => {
  const t = useTranslations();
  const axios = useAxios();

  return useMutation({
    mutationFn: async (data: GenerateComplianceReportData) => {
      const response = await axios.post(
        `/organizations/${organizationId}/audit/compliance/reports`,
        {
          standard: data.standard,
          dateFrom: data.dateFrom.toISOString(),
          dateTo: data.dateTo.toISOString(),
          targetUserId: data.targetUserId,
        }
      );
      return response.data;
    },
    onSuccess: (result, variables) => {
      // Create download link
      const blob = new Blob([JSON.stringify(result, null, 2)], {
        type: "application/json",
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `compliance-report-${variables.standard}-${new Date().toISOString()}.json`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast.success(t("audit.hooks.reportDone"), {
        description: t("audit.hooks.reportDoneDescription", { standard: variables.standard.toUpperCase() }),
      });
    },
    onError: (error) => {
      toast.error(t("audit.hooks.reportError"), {
        description:
          (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          t("audit.hooks.reportErrorFallback"),
      });
    },
  });
};
