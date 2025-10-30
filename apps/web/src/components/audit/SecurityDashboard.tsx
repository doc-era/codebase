"use client";

import { useState } from "react";
import {
  Shield,
  AlertTriangle,
  CheckCircle,
  Activity,
  TrendingUp,
  Download,
  FileText,
  Calendar,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  useSecurityAlertsQuery,
  useAuditLogsQuery,
  useGenerateComplianceReportMutation,
} from "@/hooks/api/audit";
import { toast } from "sonner";
import { format, subDays } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { cn } from "@/lib/utils";

type SecurityDashboardProps = {
  orgId: string;
};

export function SecurityDashboard({ orgId }: SecurityDashboardProps) {
  const [dateFrom, setDateFrom] = useState<Date>(subDays(new Date(), 30));
  const [dateTo, setDateTo] = useState<Date>(new Date());

  // Fetch alerts (last 30 days)
  const { data: allAlerts } = useSecurityAlertsQuery({
    organizationId: orgId,
    limit: 1000,
  });
  const { data: unresolvedAlerts } = useSecurityAlertsQuery({
    organizationId: orgId,
    resolved: false,
    limit: 1000,
  });
  const { data: highSeverityAlerts } = useSecurityAlertsQuery({
    organizationId: orgId,
    severity: "high",
    resolved: false,
    limit: 1000,
  });

  // Fetch audit logs for activity metrics
  const { data: auditData } = useAuditLogsQuery({
    organizationId: orgId,
    dateFrom,
    dateTo,
    limit: 1000,
  });

  const generateReportMutation = useGenerateComplianceReportMutation({
    organizationId: orgId,
  });

  const handleGenerateReport = async (
    reportType: "lgpd" | "iso27001" | "soc2"
  ) => {
    try {
      const result = await generateReportMutation.mutateAsync({
        reportType,
        dateFrom,
        dateTo,
      });

      // Create download link
      const blob = new Blob([JSON.stringify(result, null, 2)], {
        type: "application/json",
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `compliance-report-${reportType}-${new Date().toISOString()}.json`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast.success("Relatório gerado", {
        description: `Relatório de compliance ${reportType.toUpperCase()} gerado com sucesso`,
      });
    } catch (error) {
      toast.error("Erro ao gerar relatório", {
        description:
          error instanceof Error
            ? error.message
            : "Não foi possível gerar o relatório de compliance",
      });
    }
  };

  const totalAlerts = allAlerts?.total || 0;
  const unresolvedCount = unresolvedAlerts?.total || 0;
  const highSeverityCount = highSeverityAlerts?.total || 0;
  const totalLogs = auditData?.total || 0;

  // Calculate alert types distribution
  const alertsByType =
    allAlerts?.alerts.reduce(
      (acc, alert) => {
        acc[alert.alertType] = (acc[alert.alertType] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    ) || {};

  return (
    <div className="space-y-6">
      {/* Key Metrics */}
      <div className="grid grid-cols-1 @[600px]:grid-cols-2 @[1200px]:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Alertas Totais
            </CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalAlerts}</div>
            <p className="text-xs text-muted-foreground">Últimos 30 dias</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Alertas Pendentes
            </CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{unresolvedCount}</div>
            <p className="text-xs text-muted-foreground">Requerem atenção</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Alta Severidade
            </CardTitle>
            <Shield className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {highSeverityCount}
            </div>
            <p className="text-xs text-muted-foreground">
              Críticos não resolvidos
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Atividades</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalLogs}</div>
            <p className="text-xs text-muted-foreground">
              Logs no período selecionado
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Alert Distribution */}
      <Card>
        <CardHeader>
          <CardTitle>Distribuição de Alertas por Tipo</CardTitle>
          <CardDescription>
            Análise dos tipos de alertas detectados
          </CardDescription>
        </CardHeader>
        <CardContent>
          {Object.keys(alertsByType).length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
              <CheckCircle className="h-12 w-12 mb-2 text-green-500" />
              <p>Nenhum alerta detectado no período</p>
              <p className="text-xs">Sistema seguro</p>
            </div>
          ) : (
            <div className="space-y-3">
              {Object.entries(alertsByType).map(([type, count]) => (
                <div
                  key={type}
                  className="flex items-center justify-between p-3 rounded-lg border"
                >
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="h-5 w-5 text-yellow-600" />
                    <div>
                      <div className="font-medium capitalize">
                        {type.replace(/_/g, " ")}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {count} ocorrência{count !== 1 ? "s" : ""}
                      </div>
                    </div>
                  </div>
                  <Badge variant="secondary">{count}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Compliance Reports */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Relatórios de Compliance
          </CardTitle>
          <CardDescription>
            Gere relatórios para auditoria externa e conformidade
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Date Range Selector */}
          <div className="flex flex-col @[900px]:flex-row gap-4 @[900px]:items-center">
            <div className="text-sm font-medium">Período:</div>
            <div className="flex gap-2 flex-wrap">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className={cn(
                      "w-full @[900px]:w-auto justify-start text-left font-normal"
                    )}
                  >
                    <Calendar className="mr-2 h-4 w-4" />
                    {format(dateFrom, "dd MMM yyyy", { locale: ptBR })}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={dateFrom}
                    onSelect={(date) => date && setDateFrom(date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>

              <span className="self-center text-muted-foreground">até</span>

              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className={cn(
                      "w-full @[900px]:w-auto justify-start text-left font-normal"
                    )}
                  >
                    <Calendar className="mr-2 h-4 w-4" />
                    {format(dateTo, "dd MMM yyyy", { locale: ptBR })}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={dateTo}
                    onSelect={(date) => date && setDateTo(date)}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {/* Report Buttons */}
          <div className="grid grid-cols-1 @[900px]:grid-cols-3 gap-3">
            <Button
              variant="outline"
              onClick={() => handleGenerateReport("lgpd")}
              disabled={generateReportMutation.isPending}
              className="justify-start"
            >
              <Download className="mr-2 h-4 w-4" />
              Relatório LGPD
            </Button>
            <Button
              variant="outline"
              onClick={() => handleGenerateReport("iso27001")}
              disabled={generateReportMutation.isPending}
              className="justify-start"
            >
              <Download className="mr-2 h-4 w-4" />
              Relatório ISO 27001
            </Button>
            <Button
              variant="outline"
              onClick={() => handleGenerateReport("soc2")}
              disabled={generateReportMutation.isPending}
              className="justify-start"
            >
              <Download className="mr-2 h-4 w-4" />
              Relatório SOC 2
            </Button>
          </div>

          <div className="text-xs text-muted-foreground">
            Os relatórios incluem todos os logs de auditoria e incidentes de
            segurança no período selecionado, formatados de acordo com os
            requisitos de cada framework.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
