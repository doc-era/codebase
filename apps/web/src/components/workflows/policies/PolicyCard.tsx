"use client";

import { useState } from "react";
import { Badge } from "@/components/de";
import { iconButtonClass } from "@/components/customers/ui";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ApprovalPolicy } from "@/types/approval-workflows";
import { ApprovalPolicyTriggerType } from "@/types/enums";
import { MoreHorizontal, Edit, Trash2, Eye, ListOrdered } from "lucide-react";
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
      <li className="flex items-start gap-3 border-t border-de-border px-4 py-3 first:border-t-0">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium break-words">{policy.name}</span>
            <Badge tone="info" dot={false}>
              {getTriggerTypeLabel(policy.triggerType)}
            </Badge>
            {!policy.isActive && <Badge>Inativa</Badge>}
          </div>
          {policy.description && (
            <p className="m-0 line-clamp-2 text-[13px] leading-[18px] text-de-ink-muted">{policy.description}</p>
          )}
          <p className="m-0 flex flex-wrap items-center gap-x-1.5 text-xs leading-4 text-de-ink-subtle">
            <ListOrdered className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
            {policy.steps.length} {policy.steps.length === 1 ? "etapa" : "etapas"}
            <span aria-hidden="true">·</span>
            {policy.documentTypes && policy.documentTypes.length > 0
              ? `Tipos de documento: ${policy.documentTypes.map((docType) => docType.name).join(", ")}`
              : "Aplica-se a todos os documentos"}
          </p>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label={`Ações de ${policy.name}`} className={iconButtonClass}>
              <MoreHorizontal />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48 font-de-sans">
            <DropdownMenuItem onClick={() => setViewOpen(true)}>
              <Eye className="mr-2 size-4" />
              Ver Detalhes
            </DropdownMenuItem>

            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setEditOpen(true)}>
              <Edit className="mr-2 size-4" />
              Editar
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setDeleteOpen(true)} className="text-de-danger focus:text-de-danger">
              <Trash2 className="mr-2 size-4" />
              Excluir
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </li>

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
