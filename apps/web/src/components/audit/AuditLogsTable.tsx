"use client";

import { useState } from "react";
import { FileText, Download, Calendar, AlertCircle, Eye } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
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
  useAuditLogsQuery,
  useExportAuditLogsMutation,
} from "@/hooks/api/audit";
import {
  AuditLogFilters,
  AuditAction,
  ResourceType,
  AuditSeverity,
} from "@/types/audit";
import { AuditLogDetailsDialog } from "./AuditLogDetailsDialog";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type AuditLogsTableProps = {
  orgId: string;
};

const actionLabels: Record<AuditAction, string> = {
  view: "Visualizar",
  download: "Download",
  print: "Imprimir",
  edit: "Editar",
  delete: "Excluir",
  create: "Criar",
  share: "Compartilhar",
  approve: "Aprovar",
  reject: "Rejeitar",
  delegate: "Delegar",
  comment: "Comentar",
  restore: "Restaurar",
  update_permissions: "Atualizar Permissões",
  invite: "Convidar",
  remove: "Remover",
};

const resourceTypeLabels: Record<ResourceType, string> = {
  document: "Documento",
  folder: "Pasta",
  user: "Usuário",
  member: "Membro",
  policy: "Política",
  approval: "Aprovação",
  comment: "Comentário",
  department: "Departamento",
  permission_set: "Conjunto de Permissões",
};

const severityColors = {
  info: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  warning:
    "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  critical: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

export function AuditLogsTable({ orgId }: AuditLogsTableProps) {
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [filters, setFilters] = useState<AuditLogFilters>({});
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
  const [dateFrom, setDateFrom] = useState<Date | undefined>(undefined);
  const [dateTo, setDateTo] = useState<Date | undefined>(undefined);

  const { data, isLoading, error } = useAuditLogsQuery({
    organizationId: orgId,
    ...filters,
    limit,
    offset: (page - 1) * limit,
  });

  const exportMutation = useExportAuditLogsMutation({
    organizationId: orgId,
  });

  const handleExport = async (format: "json" | "csv") => {
    try {
      const result = await exportMutation.mutateAsync({
        filters,
        format,
      });

      // Create download link
      const blob = new Blob(
        [
          format === "json"
            ? JSON.stringify(result.data, null, 2)
            : result.data,
        ],
        { type: format === "json" ? "application/json" : "text/csv" }
      );
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `audit-logs-${new Date().toISOString()}.${format}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast.success("Exportação concluída", {
        description: `Logs exportados em formato ${format.toUpperCase()}`,
      });
    } catch (error) {
      toast.error("Erro ao exportar", {
        description:
          error instanceof Error
            ? error.message
            : "Não foi possível exportar os logs de auditoria",
      });
    }
  };

  const logs = data?.logs || [];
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
              <AlertCircle className="h-8 w-8 sm:h-10 sm:w-10 text-destructive" />
            </EmptyMedia>
            <EmptyTitle>Erro ao carregar logs</EmptyTitle>
            <EmptyDescription>
              Erro ao carregar logs de auditoria. Por favor, tente novamente.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col @[900px]:flex-row gap-4">
          <div className="flex-1">
            <Input
              placeholder="Buscar por nome do membro..."
              value={filters.memberId || ""}
              onChange={(e) =>
                setFilters({
                  ...filters,
                  memberId: e.target.value || undefined,
                })
              }
              className="w-full shadow-sm transition-all duration-200 hover:shadow-md"
            />
          </div>
          <div className="flex gap-2 flex-wrap @[900px]:flex-nowrap">
            <Select
              value={filters.action || "all"}
              onValueChange={(value) =>
                setFilters({
                  ...filters,
                  action: value === "all" ? undefined : (value as AuditAction),
                })
              }
            >
              <SelectTrigger className="w-full @[900px]:w-[180px] shadow-sm transition-all duration-200 hover:shadow-md">
                <SelectValue placeholder="Ação" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as ações</SelectItem>
                {Object.entries(actionLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filters.resourceType || "all"}
              onValueChange={(value) =>
                setFilters({
                  ...filters,
                  resourceType:
                    value === "all" ? undefined : (value as ResourceType),
                })
              }
            >
              <SelectTrigger className="w-full @[900px]:w-[180px] shadow-sm transition-all duration-200 hover:shadow-md">
                <SelectValue placeholder="Recurso" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os recursos</SelectItem>
                {Object.entries(resourceTypeLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filters.severity || "all"}
              onValueChange={(value) =>
                setFilters({
                  ...filters,
                  severity:
                    value === "all" ? undefined : (value as AuditSeverity),
                })
              }
            >
              <SelectTrigger className="w-full @[900px]:w-[180px] shadow-sm transition-all duration-200 hover:shadow-md">
                <SelectValue placeholder="Severidade" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as severidades</SelectItem>
                <SelectItem value="info">Info</SelectItem>
                <SelectItem value="warning">Aviso</SelectItem>
                <SelectItem value="critical">Crítico</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-col @[900px]:flex-row gap-4 @[900px]:items-center @[900px]:justify-between">
          <div className="flex gap-2 flex-wrap">
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className={cn(
                    "w-full @[900px]:w-auto justify-start text-left font-normal shadow-sm transition-all duration-200 hover:shadow-md",
                    !dateFrom && "text-muted-foreground"
                  )}
                >
                  <Calendar className="mr-2 h-4 w-4" />
                  {dateFrom
                    ? format(dateFrom, "dd MMM yyyy", { locale: ptBR })
                    : "Data inicial"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <CalendarComponent
                  mode="single"
                  selected={dateFrom}
                  onSelect={(date) => {
                    setDateFrom(date);
                    setFilters({ ...filters, dateFrom: date });
                  }}
                  initialFocus
                />
              </PopoverContent>
            </Popover>

            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className={cn(
                    "w-full @[900px]:w-auto justify-start text-left font-normal shadow-sm transition-all duration-200 hover:shadow-md",
                    !dateTo && "text-muted-foreground"
                  )}
                >
                  <Calendar className="mr-2 h-4 w-4" />
                  {dateTo
                    ? format(dateTo, "dd MMM yyyy", { locale: ptBR })
                    : "Data final"}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <CalendarComponent
                  mode="single"
                  selected={dateTo}
                  onSelect={(date) => {
                    setDateTo(date);
                    setFilters({ ...filters, dateTo: date });
                  }}
                  initialFocus
                />
              </PopoverContent>
            </Popover>

            {(dateFrom ||
              dateTo ||
              filters.action ||
              filters.resourceType ||
              filters.severity) && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setFilters({});
                  setDateFrom(undefined);
                  setDateTo(undefined);
                }}
                className="shadow-sm transition-all duration-200 hover:shadow-md"
              >
                Limpar filtros
              </Button>
            )}
          </div>

          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleExport("csv")}
              disabled={exportMutation.isPending}
              className="shadow-sm transition-all duration-200 hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="mr-2 h-4 w-4" />
              CSV
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleExport("json")}
              disabled={exportMutation.isPending}
              className="shadow-sm transition-all duration-200 hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="mr-2 h-4 w-4" />
              JSON
            </Button>
          </div>
        </div>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="rounded-md border">
          <div className="p-4 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton variant="text" className="h-4 w-32" />
                <Skeleton variant="text" className="h-4 w-24" />
                <Skeleton
                  variant="rectangular"
                  className="h-5 w-20 rounded-full"
                />
                <Skeleton variant="text" className="h-4 w-28" />
                <Skeleton variant="text" className="h-4 w-24" />
                <Skeleton variant="text" className="h-4 w-32" />
                <Skeleton
                  variant="rectangular"
                  className="h-5 w-16 rounded-full"
                />
                <Skeleton
                  variant="rectangular"
                  className="h-8 w-8 rounded-md ml-auto"
                />
              </div>
            ))}
          </div>
        </div>
      ) : logs.length === 0 ? (
        <div className="py-8 sm:py-12">
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <FileText className="h-8 w-8 sm:h-10 sm:w-10" />
              </EmptyMedia>
              <EmptyTitle>Nenhum log encontrado</EmptyTitle>
              <EmptyDescription>
                Nenhum log de auditoria encontrado com os filtros aplicados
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
                  <TableHead>Membro</TableHead>
                  <TableHead>Ação</TableHead>
                  <TableHead>Recurso</TableHead>
                  <TableHead>IP</TableHead>
                  <TableHead>Localização</TableHead>
                  <TableHead>Severidade</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="font-mono text-xs">
                      {format(new Date(log.createdAt), "dd/MM/yyyy HH:mm:ss", {
                        locale: ptBR,
                      })}
                    </TableCell>
                    <TableCell>
                      {log.memberName ||
                        (log.isSystemAction ? "Sistema" : "N/A")}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="shadow-sm">
                        {actionLabels[log.action] || log.action}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {resourceTypeLabels[log.resourceType] || log.resourceType}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {log.ipAddress || "N/A"}
                    </TableCell>
                    <TableCell>
                      {log.geolocation
                        ? `${log.geolocation.city || ""}, ${log.geolocation.country || ""}`
                        : "N/A"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        className={`${severityColors[log.severity]} shadow-sm`}
                        variant="outline"
                      >
                        {log.severity}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedLogId(log.id)}
                        className="shadow-sm transition-all duration-200 hover:shadow-md"
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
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

      {/* Details Dialog */}
      <AuditLogDetailsDialog
        organizationId={orgId}
        logId={selectedLogId}
        open={!!selectedLogId}
        onOpenChange={(open) => !open && setSelectedLogId(null)}
      />
    </div>
  );
}
