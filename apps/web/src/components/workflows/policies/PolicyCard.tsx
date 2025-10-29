"use client";

import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ApprovalPolicy } from "@/types/approval-workflows";
import { ApprovalPolicyTriggerType } from "@/types/enums";
import { MoreVertical, Edit, Trash2, Eye, ListOrdered } from "lucide-react";
import { ViewPolicyDialog } from "./ViewPolicyDialog";
import { EditPolicyDialog } from "./EditPolicyDialog";
import { DeletePolicyDialog } from "./DeletePolicyDialog";

interface PolicyCardProps {
  policy: ApprovalPolicy;
  orgId: string;
}

export function PolicyCard({ policy, orgId }: PolicyCardProps) {
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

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

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between">
            <div className="space-y-1 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <CardTitle className="text-lg">{policy.name}</CardTitle>
                {!policy.isActive && (
                  <Badge variant="outline" className="text-xs">
                    Inativa
                  </Badge>
                )}
              </div>
              {policy.description && (
                <CardDescription className="line-clamp-2">
                  {policy.description}
                </CardDescription>
              )}
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setViewOpen(true)}>
                  <Eye className="mr-2 h-4 w-4" />
                  Ver Detalhes
                </DropdownMenuItem>

                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => setEditOpen(true)}>
                  <Edit className="mr-2 h-4 w-4" />
                  Editar
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setDeleteOpen(true)}
                  className="text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Excluir
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Tipo de gatilho:</span>
            <Badge variant="secondary">
              {getTriggerTypeLabel(policy.triggerType)}
            </Badge>
          </div>

          {policy.documentTypes && policy.documentTypes.length > 0 ? (
            <div className="space-y-1">
              <span className="text-sm text-muted-foreground">
                Tipos de documento:
              </span>
              <div className="flex flex-wrap gap-1">
                {policy.documentTypes.map((docType) => (
                  <Badge key={docType.id} variant="outline" className="text-xs">
                    {docType.name}
                  </Badge>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">
              Aplica-se a todos os documentos
            </div>
          )}

          <div className="flex items-center text-sm text-muted-foreground">
            <ListOrdered className="mr-2 h-4 w-4" />
            {policy.steps.length}{" "}
            {policy.steps.length === 1 ? "etapa" : "etapas"}
          </div>
        </CardContent>
      </Card>

      <ViewPolicyDialog
        policy={policy}
        orgId={orgId}
        open={viewOpen}
        onOpenChange={setViewOpen}
      />

      <EditPolicyDialog
        policy={policy}
        orgId={orgId}
        open={editOpen}
        onOpenChange={setEditOpen}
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
