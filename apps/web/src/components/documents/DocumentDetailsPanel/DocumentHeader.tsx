"use client";

import {
  Folder,
  FileText,
  MoreVertical,
  Edit2,
  Trash2,
  MessageSquare,
  CheckCircle2,
  FileSignature,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { WorkflowsFeatureGate } from "@/components/workflows/WorkflowsFeatureGate";
import { BaseSectionProps } from "./types";
import { useOrganizationProduct } from "../../../hooks/use-product";

interface DocumentHeaderProps extends BaseSectionProps {
  onEditDocument?: () => void;
  onDeleteDocument?: () => void;
  onEditFolder?: () => void;
  onDeleteFolder?: () => void;
  onToggleComments?: () => void;
  onInitiateApproval?: () => void;
  onCreateSignatureRequest?: () => void;
}

export function DocumentHeader({
  selectedNode,
  orgId,
  onEditDocument,
  onDeleteDocument,
  onEditFolder,
  onDeleteFolder,
  onToggleComments,
  onInitiateApproval,
  onCreateSignatureRequest,
}: DocumentHeaderProps) {
  const hasProduct = useOrganizationProduct(orgId);

  return (
    <div className="flex flex-col @[600px]:flex-row @[600px]:items-start gap-4">
      <div className="flex items-start gap-4 flex-1">
        <div className="p-3 rounded-lg bg-muted">
          {selectedNode.type === "folder" ? (
            <Folder className="h-8 w-8 text-blue-500" />
          ) : (
            <FileText className="h-8 w-8 text-green-500" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-xl @[600px]:text-2xl font-bold truncate">
            {selectedNode.name}
          </h2>
          {selectedNode.description && (
            <p className="text-sm text-muted-foreground capitalize">
              {selectedNode.description}
            </p>
          )}
        </div>
      </div>
      <div className="flex gap-2 items-center">
        {selectedNode.type === "document" && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline">
                <MoreVertical className="h-4 w-4" />
                <span className="sr-only">Mais opções</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <WorkflowsFeatureGate orgId={orgId}>
                <OrganizationPermissionGuard permission="workflows.create">
                  <DropdownMenuItem
                    onClick={onInitiateApproval}
                    className="@[600px]:hidden"
                  >
                    <CheckCircle2 className="h-4 w-4 mr-2" />
                    Iniciar Aprovação
                  </DropdownMenuItem>
                  <DropdownMenuSeparator className="@[600px]:hidden" />
                </OrganizationPermissionGuard>
              </WorkflowsFeatureGate>

              {hasProduct("document-signer") && (
                <OrganizationPermissionGuard permission="document_signer.create_request">
                  <DropdownMenuItem onClick={onCreateSignatureRequest}>
                    <FileSignature className="h-4 w-4 mr-2" />
                    Solicitar Assinatura
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </OrganizationPermissionGuard>
              )}

              <OrganizationPermissionGuard permission="comments.view">
                <DropdownMenuItem onClick={onToggleComments}>
                  <MessageSquare className="h-4 w-4 mr-2" />
                  Comentários
                </DropdownMenuItem>
              </OrganizationPermissionGuard>

              <OrganizationPermissionGuard permission="documents.edit">
                <DropdownMenuItem onClick={onEditDocument}>
                  <Edit2 className="h-4 w-4 mr-2" />
                  Editar
                </DropdownMenuItem>
              </OrganizationPermissionGuard>

              <DropdownMenuSeparator />

              <OrganizationPermissionGuard permission="documents.delete">
                <DropdownMenuItem
                  onClick={onDeleteDocument}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Excluir
                </DropdownMenuItem>
              </OrganizationPermissionGuard>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {selectedNode.type === "folder" && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="outline">
                <MoreVertical className="h-4 w-4" />
                <span className="sr-only">Mais opções</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <OrganizationPermissionGuard permission="folders.edit">
                <DropdownMenuItem onClick={onEditFolder}>
                  <Edit2 className="h-4 w-4 mr-2" />
                  Editar
                </DropdownMenuItem>
              </OrganizationPermissionGuard>

              <DropdownMenuSeparator />

              <OrganizationPermissionGuard permission="folders.delete">
                <DropdownMenuItem
                  onClick={onDeleteFolder}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Excluir
                </DropdownMenuItem>
              </OrganizationPermissionGuard>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </div>
  );
}
