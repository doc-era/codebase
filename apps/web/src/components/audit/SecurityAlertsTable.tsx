"use client";

import { useState } from "react";
import { AlertTriangle, Shield, CheckCircle, Clock } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useSecurityAlertsQuery,
  useResolveSecurityAlertMutation,
} from "@/hooks/api/audit";
import { SecurityAlertType, SecurityAlertSeverity } from "@/types/audit";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ResolveAlertDialog } from "./ResolveAlertDialog";
import { toast } from "sonner";

type SecurityAlertsTableProps = {
  orgId: string;
};

const alertTypeLabels: Record<SecurityAlertType, string> = {
  mass_download: "Download em Massa",
  unusual_access: "Acesso Incomum",
  failed_attempts: "Tentativas Falhadas",
  suspicious_location: "Localização Suspeita",
  privilege_escalation: "Elevação de Privilégios",
};

const severityColors: Record<SecurityAlertSeverity, string> = {
  low: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  medium:
    "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  high: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

export function SecurityAlertsTable({ orgId }: SecurityAlertsTableProps) {
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [alertType, setAlertType] = useState<SecurityAlertType | undefined>();
  const [severity, setSeverity] = useState<SecurityAlertSeverity | undefined>();
  const [resolved, setResolved] = useState<boolean | undefined>(false);
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(null);

  const { data, isLoading, error } = useSecurityAlertsQuery({
    organizationId: orgId,
    alertType,
    severity,
    resolved,
    limit,
    offset: (page - 1) * limit,
  });

  const resolveMutation = useResolveSecurityAlertMutation({
    organizationId: orgId,
  });

  const handleResolve = async (alertId: string, notes: string) => {
    try {
      await resolveMutation.mutateAsync({
        alertId,
        resolutionNotes: notes,
      });
      toast.success("Alerta resolvido", {
        description: "O alerta de segurança foi marcado como resolvido",
      });
      setSelectedAlertId(null);
    } catch {
      toast.error("Erro ao resolver", {
        description: "Não foi possível resolver o alerta",
      });
    }
  };

  const alerts = data?.alerts || [];
  const total = data?.total || 0;

  const startIndex = (page - 1) * limit + 1;
  const endIndex = Math.min(page * limit, total);
  const totalPages = Math.ceil(total / limit);

  if (error) {
    return (
      <div className="py-8 sm:py-12">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <AlertTriangle className="h-8 w-8 sm:h-10 sm:w-10 text-destructive" />
            </EmptyMedia>
            <EmptyTitle>Erro ao carregar alertas</EmptyTitle>
            <EmptyDescription>
              Erro ao carregar alertas de segurança. Por favor, tente novamente.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col @[900px]:flex-row gap-3 sm:gap-4">
        <Select
          value={alertType || "all"}
          onValueChange={(value) =>
            setAlertType(
              value === "all" ? undefined : (value as SecurityAlertType)
            )
          }
        >
          <SelectTrigger className="w-full @[900px]:w-[200px] shadow-sm transition-all duration-200 hover:shadow-md">
            <SelectValue placeholder="Tipo de Alerta" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os tipos</SelectItem>
            {Object.entries(alertTypeLabels).map(([value, label]) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={severity || "all"}
          onValueChange={(value) =>
            setSeverity(
              value === "all" ? undefined : (value as SecurityAlertSeverity)
            )
          }
        >
          <SelectTrigger className="w-full @[900px]:w-[180px] shadow-sm transition-all duration-200 hover:shadow-md">
            <SelectValue placeholder="Severidade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as severidades</SelectItem>
            <SelectItem value="low">Baixa</SelectItem>
            <SelectItem value="medium">Média</SelectItem>
            <SelectItem value="high">Alta</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={
            resolved === undefined ? "all" : resolved ? "resolved" : "pending"
          }
          onValueChange={(value) =>
            setResolved(value === "all" ? undefined : value === "resolved")
          }
        >
          <SelectTrigger className="w-full @[900px]:w-[180px] shadow-sm transition-all duration-200 hover:shadow-md">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="pending">Pendentes</SelectItem>
            <SelectItem value="resolved">Resolvidos</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="rounded-md border">
          <div className="p-4 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton variant="text" className="h-4 w-32" />
                <Skeleton
                  variant="rectangular"
                  className="h-5 w-24 rounded-full"
                />
                <Skeleton variant="text" className="h-4 w-48" />
                <Skeleton variant="text" className="h-4 w-24" />
                <Skeleton
                  variant="rectangular"
                  className="h-5 w-16 rounded-full"
                />
                <Skeleton
                  variant="rectangular"
                  className="h-5 w-20 rounded-full"
                />
                <Skeleton
                  variant="rectangular"
                  className="h-8 w-20 rounded-md ml-auto"
                />
              </div>
            ))}
          </div>
        </div>
      ) : alerts.length === 0 ? (
        <div className="py-8 sm:py-12">
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Shield className="h-8 w-8 sm:h-10 sm:w-10" />
              </EmptyMedia>
              <EmptyTitle>Nenhum alerta encontrado</EmptyTitle>
              <EmptyDescription>
                Nenhum alerta de segurança encontrado com os filtros aplicados
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        </div>
      ) : (
        <>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data/Hora</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Membro</TableHead>
                  <TableHead>Severidade</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {alerts.map((alert) => (
                  <TableRow key={alert.id}>
                    <TableCell className="font-mono text-xs">
                      {format(new Date(alert.createdAt), "dd/MM/yyyy HH:mm", {
                        locale: ptBR,
                      })}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="shadow-sm">
                        {alertTypeLabels[alert.alertType] || alert.alertType}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-xs truncate">
                      {alert.description}
                    </TableCell>
                    <TableCell>{alert.memberName || "N/A"}</TableCell>
                    <TableCell>
                      <Badge
                        className={`${severityColors[alert.severity]} shadow-sm`}
                        variant="outline"
                      >
                        {alert.severity}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {alert.resolvedAt ? (
                        <div className="flex items-center gap-1.5 text-green-600">
                          <CheckCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          <span className="text-xs sm:text-sm">Resolvido</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-yellow-600">
                          <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          <span className="text-xs sm:text-sm">Pendente</span>
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {!alert.resolvedAt && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedAlertId(alert.id)}
                          className="shadow-sm transition-all duration-200 hover:shadow-md"
                        >
                          Resolver
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <div className="flex flex-col @[600px]:flex-row items-center justify-between gap-3 sm:gap-4">
            <div className="text-xs sm:text-sm text-muted-foreground">
              Mostrando {startIndex} a {endIndex} de {total} registros
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page - 1)}
                disabled={page === 1}
                className="shadow-sm transition-all duration-200 hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Anterior
              </Button>
              <div className="text-xs sm:text-sm">
                Página {page} de {totalPages}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page + 1)}
                disabled={page >= totalPages}
                className="shadow-sm transition-all duration-200 hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Próxima
              </Button>
            </div>
          </div>
        </>
      )}

      {/* Resolve Dialog */}
      <ResolveAlertDialog
        alertId={selectedAlertId}
        open={!!selectedAlertId}
        onOpenChange={(open) => !open && setSelectedAlertId(null)}
        onResolve={handleResolve}
      />
    </div>
  );
}
