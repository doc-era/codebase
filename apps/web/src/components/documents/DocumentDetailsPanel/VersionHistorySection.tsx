"use client";

import { useState, useMemo } from "react";
import {
  Upload,
  Eye,
  Download,
  Trash2,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { CardTitle } from "@/components/ui/card";
import { CollapsibleCard } from "../../ui/CollapsibleCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { format, formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { useDocumentVersionsQuery } from "@/hooks/api/documents/use-document-versions.query";
import { useDownloadFileMutation } from "@/hooks/api/storage/use-download-file.mutation";
import { useDeleteVersionMutation } from "@/hooks/api/documents/use-delete-version.mutation";
import { useDocumentWorkflowsQuery } from "@/hooks/api/workflows/approvals/use-document-workflows.query";
import { ApprovalStatusBadge } from "@/components/workflows/approvals/ApprovalStatusBadge";
import { UploadVersionDialog } from "../documents/dialogs/UploadVersionDialog";
import { ViewSignaturesDialog } from "./ViewSignaturesDialog";
import { VersionApprovalSheet } from "./VersionApprovalSheet";
import { formatBytes } from "@/lib/baseUtils";
import { DocumentSectionProps, PreviewVersion } from "./types";
import { useOrganizationProduct } from "@/hooks/use-product";

interface VersionHistorySectionProps extends DocumentSectionProps {
  currentUserId: string;
  onPreviewVersion: (preview: PreviewVersion) => void;
}

export function VersionHistorySection({
  selectedNode,
  orgId,
  currentUserId,
  onPreviewVersion,
}: VersionHistorySectionProps) {
  const [uploadVersionOpen, setUploadVersionOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    versionId: string;
    versionNumber: number;
  } | null>(null);
  const [signaturesDialog, setSignaturesDialog] = useState<{
    versionId: string;
    versionNumber: number;
  } | null>(null);
  const [approvalSheet, setApprovalSheet] = useState<{
    versionId: string;
    versionNumber: number;
  } | null>(null);

  const hasProduct = useOrganizationProduct(orgId);
  const hasWorkflowsProduct = useMemo(
    () => hasProduct("document-workflows"),
    [hasProduct]
  );

  const { data: versionsData, isLoading: isLoadingVersions } =
    useDocumentVersionsQuery({
      organizationId: orgId,
      documentId: selectedNode.id,
      enabled: selectedNode.type === "document",
    });

  const { data: workflowsData } = useDocumentWorkflowsQuery({
    orgId,
    documentId: selectedNode.id,
    enabled: selectedNode.type === "document" && hasWorkflowsProduct,
  });

  // Create a map of versionId to workflow for quick lookup
  const versionWorkflowMap = useMemo(() => {
    if (!workflowsData) return new Map();
    const map = new Map();
    workflowsData.forEach((workflow) => {
      map.set(workflow.documentVersionId, workflow);
    });
    return map;
  }, [workflowsData]);

  const downloadMutation = useDownloadFileMutation();

  const deleteVersionMutation = useDeleteVersionMutation({
    organizationId: orgId,
    documentId: selectedNode.id,
  });

  const handleDownload = async (storageFileId: string) => {
    try {
      const data = await downloadMutation.mutateAsync(storageFileId);

      // Trigger download
      const link = document.createElement("a");
      link.href = data.url;
      link.download = "";
      link.target = "_blank";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Failed to download file:", error);
    }
  };

  const handleDeleteConfirm = () => {
    if (deleteConfirmation) {
      deleteVersionMutation.mutate(
        { versionId: deleteConfirmation.versionId },
        {
          onSuccess: () => {
            setDeleteConfirmation(null);
          },
        }
      );
    }
  };

  return (
    <OrganizationPermissionGuard permission="documents.view">
      <CollapsibleCard
        id="version-history"
        header={
          <div className="flex flex-row items-center justify-between w-full">
            <CardTitle className="text-base">Histórico de Versões</CardTitle>

            <OrganizationPermissionGuard permission="documents.create">
              <Button
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  setUploadVersionOpen(true);
                }}
                variant="outline"
              >
                <Upload className="mr-2 h-4 w-4" />
                Nova Versão
              </Button>
            </OrganizationPermissionGuard>
          </div>
        }
      >
        <div className="space-y-0">
          {isLoadingVersions && (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                </div>
              ))}
            </div>
          )}

          {!isLoadingVersions && !versionsData?.versions?.length && (
            <Alert>
              <AlertDescription>
                Nenhuma versão encontrada para este documento.
              </AlertDescription>
            </Alert>
          )}

          {!isLoadingVersions && versionsData?.versions && (
            <div className="space-y-4">
              {versionsData.versions.map((version, index) => (
                <div
                  key={version.id}
                  className="border rounded-lg p-4 space-y-3"
                >
                  {/* Version Header */}
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant={index === 0 ? "default" : "secondary"}>
                        v{version.versionNumber}
                      </Badge>
                      {index === 0 && <Badge variant="outline">Atual</Badge>}

                      {/* Approval Badge */}
                      {hasWorkflowsProduct &&
                        versionWorkflowMap.has(version.id) && (
                          <div
                            className="cursor-pointer hover:opacity-80 transition-opacity"
                            onClick={() =>
                              setApprovalSheet({
                                versionId: version.id,
                                versionNumber: version.versionNumber,
                              })
                            }
                          >
                            <ApprovalStatusBadge
                              status={
                                versionWorkflowMap.get(version.id)!.status
                              }
                              size="sm"
                            />
                          </div>
                        )}
                    </div>
                    <div className="flex gap-2">
                      {/* Signatures button - only show if version has signatures */}
                      {version.signaturesCount > 0 && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setSignaturesDialog({
                              versionId: version.id,
                              versionNumber: version.versionNumber,
                            })
                          }
                          className="relative"
                        >
                          <ShieldCheck className="h-4 w-4" />
                          {version.signaturesCount > 1 && (
                            <Badge
                              variant="secondary"
                              className="absolute -top-2 -right-2 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs"
                            >
                              {version.signaturesCount}
                            </Badge>
                          )}
                        </Button>
                      )}

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          onPreviewVersion({
                            storageFileId: version.storageFile.id,
                            mimeType: version.storageFile.mimeType,
                            fileName: version.storageFile.originalName,
                          })
                        }
                      >
                        <Eye className="h-4 w-4" />
                      </Button>

                      <OrganizationPermissionGuard permission="documents.download">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDownload(version.storageFile.id)}
                          disabled={downloadMutation.isPending}
                        >
                          {downloadMutation.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Download className="h-4 w-4" />
                          )}
                        </Button>
                      </OrganizationPermissionGuard>

                      <OrganizationPermissionGuard permission="documents.delete">
                        {/* Show delete button only for author */}
                        {currentUserId &&
                          version.uploadedBy.id === currentUserId && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                setDeleteConfirmation({
                                  versionId: version.id,
                                  versionNumber: version.versionNumber,
                                })
                              }
                              disabled={deleteVersionMutation.isPending}
                            >
                              {deleteVersionMutation.isPending &&
                              deleteConfirmation?.versionId === version.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4 text-destructive" />
                              )}
                            </Button>
                          )}
                      </OrganizationPermissionGuard>
                    </div>
                  </div>

                  {/* File Info */}
                  <div className="space-y-1">
                    <p className="text-sm font-medium truncate">
                      {version.storageFile.originalName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {version.storageFile.mimeType} •{" "}
                      {formatBytes(version.storageFile.size)}
                    </p>
                  </div>

                  {/* Upload Info */}
                  <div className="text-xs text-muted-foreground">
                    <p>
                      Enviado por {version.uploadedBy.firstName}{" "}
                      {version.uploadedBy.lastName}
                    </p>
                    <p>
                      {formatDistanceToNow(new Date(version.createdAt), {
                        addSuffix: true,
                        locale: ptBR,
                      })}{" "}
                      -{" "}
                      {format(
                        new Date(version.createdAt),
                        "dd/MM/yyyy HH:mm:ss"
                      )}
                    </p>
                  </div>

                  {/* Upload Notes */}
                  {version.uploadNotes && (
                    <div className="pt-2 border-t">
                      <p className="text-sm text-muted-foreground">
                        {version.uploadNotes}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </CollapsibleCard>

      {/* Upload Version Dialog */}
      <UploadVersionDialog
        open={uploadVersionOpen}
        onOpenChange={setUploadVersionOpen}
        organizationId={orgId}
        documentId={selectedNode.id}
        documentName={selectedNode.name}
      />

      {/* Delete Confirmation Dialog */}
      <AlertDialog
        open={!!deleteConfirmation}
        onOpenChange={(open) => !open && setDeleteConfirmation(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir versão?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir a versão v
              {deleteConfirmation?.versionNumber}? Esta ação não pode ser
              desfeita e o arquivo será permanentemente removido.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteVersionMutation.isPending}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              disabled={deleteVersionMutation.isPending}
              className="bg-destructive hover:bg-destructive/90"
            >
              {deleteVersionMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Excluindo...
                </>
              ) : (
                "Excluir"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* View Signatures Dialog */}
      {signaturesDialog && (
        <ViewSignaturesDialog
          open={!!signaturesDialog}
          onOpenChange={(open) => !open && setSignaturesDialog(null)}
          organizationId={orgId}
          documentId={selectedNode.id}
          versionId={signaturesDialog.versionId}
          versionNumber={signaturesDialog.versionNumber}
        />
      )}

      {/* Version Approval Sheet */}
      {approvalSheet && hasWorkflowsProduct && (
        <VersionApprovalSheet
          open={!!approvalSheet}
          onOpenChange={(open) => !open && setApprovalSheet(null)}
          workflow={versionWorkflowMap.get(approvalSheet.versionId)}
          versionNumber={approvalSheet.versionNumber}
          orgId={orgId}
        />
      )}
    </OrganizationPermissionGuard>
  );
}
