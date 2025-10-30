"use client";

import {
  Loader2,
  Calendar,
  MapPin,
  Monitor,
  User,
  FileText,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useAuditLogDetailsQuery } from "@/hooks/api/audit";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Alert, AlertDescription } from "@/components/ui/alert";

type AuditLogDetailsDialogProps = {
  organizationId: string;
  logId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const severityColors = {
  info: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  warning:
    "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  critical: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

export function AuditLogDetailsDialog({
  organizationId,
  logId,
  open,
  onOpenChange,
}: AuditLogDetailsDialogProps) {
  const { data: log, isLoading } = useAuditLogDetailsQuery({
    organizationId,
    logId,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Detalhes do Log de Auditoria</DialogTitle>
          <DialogDescription>
            Informações completas sobre a ação registrada
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : log ? (
          <div className="space-y-6">
            {/* Basic Info */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-sm font-medium text-muted-foreground mb-1">
                  Data/Hora
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  <span className="font-mono text-sm">
                    {format(new Date(log.createdAt), "dd/MM/yyyy HH:mm:ss", {
                      locale: ptBR,
                    })}
                  </span>
                </div>
              </div>

              <div>
                <div className="text-sm font-medium text-muted-foreground mb-1">
                  Severidade
                </div>
                <Badge
                  className={severityColors[log.severity]}
                  variant="outline"
                >
                  {log.severity.toUpperCase()}
                </Badge>
              </div>

              <div>
                <div className="text-sm font-medium text-muted-foreground mb-1">
                  Usuário
                </div>
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  <span>
                    {log.memberName || (log.isSystemAction ? "Sistema" : "N/A")}
                  </span>
                </div>
              </div>

              <div>
                <div className="text-sm font-medium text-muted-foreground mb-1">
                  Ação
                </div>
                <Badge>{log.action}</Badge>
              </div>

              <div>
                <div className="text-sm font-medium text-muted-foreground mb-1">
                  Tipo de Recurso
                </div>
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  <span>{log.resourceType}</span>
                </div>
              </div>

              <div>
                <div className="text-sm font-medium text-muted-foreground mb-1">
                  ID do Recurso
                </div>
                <code className="text-xs bg-muted px-2 py-1 rounded">
                  {log.resourceId || "N/A"}
                </code>
              </div>
            </div>

            <Separator />

            {/* Network Info */}
            <div>
              <h3 className="text-sm font-semibold mb-3">
                Informações de Rede
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-sm font-medium text-muted-foreground mb-1">
                    Endereço IP
                  </div>
                  <code className="text-xs bg-muted px-2 py-1 rounded">
                    {log.ipAddress || "N/A"}
                  </code>
                </div>

                <div>
                  <div className="text-sm font-medium text-muted-foreground mb-1">
                    Localização
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    <span className="text-sm">
                      {log.geolocation
                        ? `${log.geolocation.city || "N/A"}, ${log.geolocation.country || "N/A"}`
                        : "N/A"}
                    </span>
                  </div>
                </div>

                <div className="col-span-2">
                  <div className="text-sm font-medium text-muted-foreground mb-1">
                    User Agent
                  </div>
                  <div className="flex items-start gap-2">
                    <Monitor className="h-4 w-4 mt-0.5" />
                    <span className="text-xs break-all">
                      {log.userAgent || "N/A"}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Metadata */}
            {log.metadata && (
              <>
                <Separator />
                <div>
                  <h3 className="text-sm font-semibold mb-3">Metadados</h3>

                  {log.metadata.before && (
                    <div className="mb-4">
                      <div className="text-sm font-medium text-muted-foreground mb-2">
                        Antes
                      </div>
                      <pre className="text-xs bg-muted p-3 rounded overflow-x-auto">
                        {JSON.stringify(log.metadata.before, null, 2)}
                      </pre>
                    </div>
                  )}

                  {log.metadata.after && (
                    <div className="mb-4">
                      <div className="text-sm font-medium text-muted-foreground mb-2">
                        Depois
                      </div>
                      <pre className="text-xs bg-muted p-3 rounded overflow-x-auto">
                        {JSON.stringify(log.metadata.after, null, 2)}
                      </pre>
                    </div>
                  )}

                  {log.metadata.reason && (
                    <div className="mb-4">
                      <div className="text-sm font-medium text-muted-foreground mb-2">
                        Motivo
                      </div>
                      <p className="text-sm">{log.metadata.reason}</p>
                    </div>
                  )}

                  {log.metadata.details && (
                    <div>
                      <div className="text-sm font-medium text-muted-foreground mb-2">
                        Detalhes
                      </div>
                      <pre className="text-xs bg-muted p-3 rounded overflow-x-auto">
                        {JSON.stringify(log.metadata.details, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        ) : (
          <Alert variant="destructive">
            <AlertDescription>
              Não foi possível carregar os detalhes do log.
            </AlertDescription>
          </Alert>
        )}
      </DialogContent>
    </Dialog>
  );
}
