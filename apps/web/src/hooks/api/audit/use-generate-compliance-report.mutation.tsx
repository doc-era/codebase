import { useMutation } from "@tanstack/react-query";
import { useAxios } from "@/hooks/api/useAxios";
import { toast } from "sonner";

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

      toast.success("Relatório gerado", {
        description: `Relatório de compliance ${variables.standard.toUpperCase()} gerado com sucesso`,
      });
    },
    onError: (error) => {
      toast.error("Erro ao gerar relatório", {
        description:
          error instanceof Error
            ? error.message
            : "Não foi possível gerar o relatório de compliance",
      });
    },
  });
};
