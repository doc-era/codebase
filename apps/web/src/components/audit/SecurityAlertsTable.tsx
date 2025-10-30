"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Loader2,
  Shield,
  CheckCircle,
  Clock,
} from "lucide-react";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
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
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>
          Erro ao carregar alertas de segurança. Por favor, tente novamente.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col @[900px]:flex-row gap-4">
        <Select
          value={alertType || "all"}
          onValueChange={(value) =>
            setAlertType(
              value === "all" ? undefined : (value as SecurityAlertType)
            )
          }
        >
          <SelectTrigger className="w-full @[900px]:w-[200px]">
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
          <SelectTrigger className="w-full @[900px]:w-[180px]">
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
          <SelectTrigger className="w-full @[900px]:w-[180px]">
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
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : alerts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
          <Shield className="h-12 w-12 mb-2" />
          <p>Nenhum alerta de segurança encontrado</p>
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
                      <Badge variant="outline">
                        {alertTypeLabels[alert.alertType] || alert.alertType}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-xs truncate">
                      {alert.description}
                    </TableCell>
                    <TableCell>{alert.memberName || "N/A"}</TableCell>
                    <TableCell>
                      <Badge
                        className={severityColors[alert.severity]}
                        variant="outline"
                      >
                        {alert.severity}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {alert.resolvedAt ? (
                        <div className="flex items-center gap-1 text-green-600">
                          <CheckCircle className="h-4 w-4" />
                          <span className="text-xs">Resolvido</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 text-yellow-600">
                          <Clock className="h-4 w-4" />
                          <span className="text-xs">Pendente</span>
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {!alert.resolvedAt && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedAlertId(alert.id)}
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
          <div className="flex flex-col @[600px]:flex-row items-center justify-between gap-4">
            <div className="text-sm text-muted-foreground">
              Mostrando {startIndex} a {endIndex} de {total} registros
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page - 1)}
                disabled={page === 1}
              >
                Anterior
              </Button>
              <div className="text-sm">
                Página {page} de {totalPages}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page + 1)}
                disabled={page >= totalPages}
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
