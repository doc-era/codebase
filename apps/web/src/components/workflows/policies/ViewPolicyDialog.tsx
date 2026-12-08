"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ApprovalPolicy } from "@/types/approval-workflows";
import { ApprovalPolicyTriggerType } from "@/types/enums";
import { useGetApprovalPolicyQuery } from "@/hooks/api/workflows/policies/use-get-approval-policy.query";
import { RoleBadge } from "@/components/workflows/shared/RoleBadge";
import { Loader2, Edit, Trash2, CheckCircle2, XCircle } from "lucide-react";
import { PanelError } from "@/components/de";
import { EditPolicyDialog } from "./EditPolicyDialog";
import { DeletePolicyDialog } from "./DeletePolicyDialog";

interface ViewPolicyDialogProps {
  policy: ApprovalPolicy;
  orgId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ViewPolicyDialog({
  policy,
  orgId,
  open,
  onOpenChange,
}: ViewPolicyDialogProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data, isLoading, isError, refetch, isRefetching } = useGetApprovalPolicyQuery({
    orgId,
    policyId: policy.id,
    enabled: open,
  });

  const getTriggerTypeLabel = (type: ApprovalPolicyTriggerType) => {
    switch (type) {
      case ApprovalPolicyTriggerType.MANUAL:
        return "Manual";
      case ApprovalPolicyTriggerType.AUTO_ON_UPLOAD:
        return "Automático no Upload";
      default:
        return type;
    }
  };

  const handleEdit = () => {
    onOpenChange(false);
    setEditOpen(true);
  };

  const handleDelete = () => {
    onOpenChange(false);
    setDeleteOpen(true);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{policy.name}</DialogTitle>
            <DialogDescription>
              Detalhes da política de aprovação
            </DialogDescription>
          </DialogHeader>

          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : isError && !data ? (
            <PanelError
              title="Não foi possível carregar a política"
              onRetry={refetch}
              retrying={isRefetching}
              className="py-6"
            />
          ) : data ? (
            <div className="space-y-6">
              <div className="space-y-4">
                <div>
                  <h4 className="text-sm font-medium mb-2">Status</h4>
                  <Badge variant={data.isActive ? "default" : "outline"}>
                    {data.isActive ? (
                      <>
                        <CheckCircle2 className="mr-1 h-3 w-3" />
                        Ativa
                      </>
                    ) : (
                      <>
                        <XCircle className="mr-1 h-3 w-3" />
                        Inativa
                      </>
                    )}
                  </Badge>
                </div>

                {data.description && (
                  <div>
                    <h4 className="text-sm font-medium mb-2">Descrição</h4>
                    <p className="text-sm text-muted-foreground">
                      {data.description}
                    </p>
                  </div>
                )}

                <div>
                  <h4 className="text-sm font-medium mb-2">Tipo de Gatilho</h4>
                  <Badge variant="secondary">
                    {getTriggerTypeLabel(data.triggerType)}
                  </Badge>
                </div>

                <div>
                  <h4 className="text-sm font-medium mb-2">
                    Tipos de Documento
                  </h4>
                  {data.documentTypes && data.documentTypes.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {data.documentTypes.map((docType) => (
                        <Badge key={docType.id} variant="outline">
                          {docType.name}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Aplica-se a todos os documentos
                    </p>
                  )}
                </div>
              </div>

              <Separator />

              <div>
                <h4 className="text-sm font-medium mb-4">
                  Etapas de Aprovação ({data.steps.length})
                </h4>
                <div className="space-y-4">
                  {data.steps
                    .sort((a, b) => a.stepOrder - b.stepOrder)
                    .map((step, index) => (
                      <div
                        key={step.id}
                        className="border rounded-lg p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <Badge variant="outline">Etapa {index + 1}</Badge>
                              <span className="font-medium">
                                {step.stepName}
                              </span>
                              {step.isRequired && (
                                <Badge variant="secondary" className="text-xs">
                                  Obrigatória
                                </Badge>
                              )}
                            </div>
                            {step.slaHours && (
                              <p className="text-sm text-muted-foreground">
                                SLA: {step.slaHours} horas
                              </p>
                            )}
                          </div>
                        </div>

                        <div>
                          <p className="text-sm text-muted-foreground mb-2">
                            Cargos Aprovadores:
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {step.approverRoles &&
                            step.approverRoles.length > 0 ? (
                              step.approverRoles.map((role) => (
                                <RoleBadge key={role.id} role={role} />
                              ))
                            ) : (
                              <span className="text-sm text-muted-foreground">
                                Nenhum cargo atribuído
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          ) : null}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={handleEdit}>
              <Edit className="mr-2 h-4 w-4" />
              Editar
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              <Trash2 className="mr-2 h-4 w-4" />
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <EditPolicyDialog
        policy={policy}
        orgId={orgId}
        open={editOpen}
        onOpenChange={(open) => {
          setEditOpen(open);
          if (!open) {
            // Re-open view dialog when edit closes
            onOpenChange(true);
          }
        }}
      />

      <DeletePolicyDialog
        policy={policy}
        orgId={orgId}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />
    </>
  );
}
