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
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import {
  useSecurityAlertsQuery,
  useAuditLogsQuery,
  useGenerateComplianceReportMutation,
} from "@/hooks/api/audit";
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
    standard: "lgpd" | "iso27001" | "soc2"
  ) => {
    await generateReportMutation.mutateAsync({
      standard,
      dateFrom,
      dateTo,
    });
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
        <Card variant="elevated" className="group transition-all duration-200 hover:shadow-md hover:-translate-y-0.5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs sm:text-sm font-medium">
              Alertas Totais
            </CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors duration-200" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl sm:text-3xl font-bold">{totalAlerts}</div>
            <p className="text-xs text-muted-foreground mt-1">Últimos 30 dias</p>
          </CardContent>
        </Card>

        <Card variant="elevated" className="group transition-all duration-200 hover:shadow-md hover:-translate-y-0.5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs sm:text-sm font-medium">
              Alertas Pendentes
            </CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors duration-200" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl sm:text-3xl font-bold">{unresolvedCount}</div>
            <p className="text-xs text-muted-foreground mt-1">Requerem atenção</p>
          </CardContent>
        </Card>

        <Card variant="elevated" className="group transition-all duration-200 hover:shadow-md hover:-translate-y-0.5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs sm:text-sm font-medium">
              Alta Severidade
            </CardTitle>
            <Shield className="h-4 w-4 text-red-500 group-hover:text-red-600 transition-colors duration-200" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl sm:text-3xl font-bold text-red-600 group-hover:text-red-700 transition-colors duration-200">
              {highSeverityCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Críticos não resolvidos
            </p>
          </CardContent>
        </Card>

        <Card variant="elevated" className="group transition-all duration-200 hover:shadow-md hover:-translate-y-0.5">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs sm:text-sm font-medium">Atividades</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground group-hover:text-foreground transition-colors duration-200" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl sm:text-3xl font-bold">{totalLogs}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Logs no período selecionado
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Alert Distribution */}
      <Card variant="elevated" className="transition-all duration-200">
        <CardHeader>
          <CardTitle className="text-lg sm:text-xl">Distribuição de Alertas por Tipo</CardTitle>
          <CardDescription>
            Análise dos tipos de alertas detectados
          </CardDescription>
        </CardHeader>
        <CardContent>
          {Object.keys(alertsByType).length === 0 ? (
            <div className="py-8 sm:py-12">
              <Empty>
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <CheckCircle className="h-8 w-8 sm:h-10 sm:w-10 text-green-500" />
                  </EmptyMedia>
                  <EmptyTitle>Sistema seguro</EmptyTitle>
                  <EmptyDescription>
                    Nenhum alerta detectado no período
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            </div>
          ) : (
            <div className="space-y-2 sm:space-y-3">
              {Object.entries(alertsByType).map(([type, count]) => (
                <div
                  key={type}
                  className="flex items-center justify-between p-3 sm:p-3.5 rounded-lg border hover:bg-muted/50 hover:shadow-sm transition-all duration-200 group"
                >
                  <div className="flex items-center gap-3 sm:gap-4">
                    <AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5 text-yellow-600 group-hover:text-yellow-700 transition-colors duration-200 flex-shrink-0" />
                    <div>
                      <div className="text-sm sm:text-base font-medium capitalize">
                        {type.replace(/_/g, " ")}
                      </div>
                      <div className="text-xs sm:text-sm text-muted-foreground">
                        {count} ocorrência{count !== 1 ? "s" : ""}
                      </div>
                    </div>
                  </div>
                  <Badge variant="secondary" className="shadow-sm">{count}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Compliance Reports */}
      <Card variant="elevated" className="transition-all duration-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg sm:text-xl">
            <FileText className="h-4 w-4 sm:h-5 sm:w-5" />
            Relatórios de Compliance
          </CardTitle>
          <CardDescription>
            Gere relatórios para auditoria externa e conformidade
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Date Range Selector */}
          <div className="flex flex-col @[900px]:flex-row gap-3 sm:gap-4 @[900px]:items-center">
            <div className="text-xs sm:text-sm font-medium">Período:</div>
            <div className="flex gap-2 flex-wrap">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className={cn(
                      "w-full @[900px]:w-auto justify-start text-left font-normal shadow-sm transition-all duration-200 hover:shadow-md"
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
                      "w-full @[900px]:w-auto justify-start text-left font-normal shadow-sm transition-all duration-200 hover:shadow-md"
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
              className="justify-start shadow-sm transition-all duration-200 hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="mr-2 h-4 w-4" />
              Relatório LGPD
            </Button>
            <Button
              variant="outline"
              onClick={() => handleGenerateReport("iso27001")}
              disabled={generateReportMutation.isPending}
              className="justify-start shadow-sm transition-all duration-200 hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="mr-2 h-4 w-4" />
              Relatório ISO 27001
            </Button>
            <Button
              variant="outline"
              onClick={() => handleGenerateReport("soc2")}
              disabled={generateReportMutation.isPending}
              className="justify-start shadow-sm transition-all duration-200 hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="mr-2 h-4 w-4" />
              Relatório SOC 2
            </Button>
          </div>

          <div className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Os relatórios incluem todos os logs de auditoria e incidentes de
            segurança no período selecionado, formatados de acordo com os
            requisitos de cada framework.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
