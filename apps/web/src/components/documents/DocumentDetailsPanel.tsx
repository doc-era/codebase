"use client";

import { useState, useEffect } from "react";
import {
  FileText,
  Folder,
  Calendar,
  User,
  Download,
  Eye,
  Loader2,
  Upload,
  Trash2,
} from "lucide-react";
import { TreeNode } from "@/types/document";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useParams } from "next/navigation";
import { useDocumentVersionsQuery } from "@/hooks/api/documents/use-document-versions.query";
import { useGetSignedUrl } from "@/hooks/api/storage/use-get-signed-url.query";
import { useDeleteVersionMutation } from "@/hooks/api/documents/use-delete-version.mutation";
import { DocumentPreviewDialog } from "./DocumentPreviewDialog";
import { UploadVersionDialog } from "./UploadVersionDialog";

interface DocumentDetailsPanelProps {
  selectedNode: TreeNode | null;
}

export function DocumentDetailsPanel({
  selectedNode,
}: DocumentDetailsPanelProps) {
  const { orgId } = useParams();
  const [previewVersion, setPreviewVersion] = useState<{
    storageFileId: string;
    mimeType: string;
    fileName: string;
  } | null>(null);
  const [downloadingVersionId, setDownloadingVersionId] = useState<
    string | null
  >(null);
  const [uploadVersionOpen, setUploadVersionOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState<{
    versionId: string;
    versionNumber: number;
  } | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string>("");

  // Get current user ID from localStorage
  useEffect(() => {
    const userStr = localStorage.getItem("user");
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        setCurrentUserId(user.id);
      } catch (error) {
        console.error("Error parsing user from localStorage", error);
      }
    }
  }, []);

  const { data: versionsData, isLoading: isLoadingVersions } =
    useDocumentVersionsQuery({
      organizationId: orgId as string,
      documentId: selectedNode?.id || "",
      enabled: selectedNode?.type === "document",
    });

  const { data: downloadUrl } = useGetSignedUrl({
    storageFileId: downloadingVersionId || "",
    enabled: !!downloadingVersionId,
  });

  const deleteVersionMutation = useDeleteVersionMutation({
    organizationId: orgId as string,
    documentId: selectedNode?.id || "",
  });

  const handleDownload = (versionId: string, fileName: string) => {
    setDownloadingVersionId(versionId);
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

  // Effect to trigger download when URL is ready
  if (downloadUrl?.url && downloadingVersionId) {
    const link = document.createElement("a");
    link.href = downloadUrl.url;
    link.download = "";
    link.target = "_blank";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setDownloadingVersionId(null);
  }

  if (!selectedNode) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <FileText className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">
            Selecione um item para ver detalhes
          </h3>
          <p className="text-sm text-muted-foreground">
            Clique em uma pasta ou documento na árvore à esquerda
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4">
      {/* Header */}
      <div className="flex items-start gap-4">
        <div className="p-3 rounded-lg bg-muted">
          {selectedNode.type === "folder" ? (
            <Folder className="h-8 w-8 text-blue-500" />
          ) : (
            <FileText className="h-8 w-8 text-green-500" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-2xl font-bold truncate">{selectedNode.name}</h2>
          <p className="text-sm text-muted-foreground capitalize">
            {selectedNode.type === "folder" ? "Pasta" : "Documento"}
          </p>
        </div>
      </div>

      <Separator />

      {/* Departments */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <User className="h-4 w-4" />
            Departamentos
          </CardTitle>
        </CardHeader>
        <CardContent>
          {selectedNode.departments.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {selectedNode.departments.map((dept) => (
                <Badge key={dept.id} variant="secondary">
                  {dept.name}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Todos os membros da organização
            </p>
          )}
        </CardContent>
      </Card>

      {/* Version History - only for documents */}
      {selectedNode.type === "document" && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-base">Histórico de Versões</CardTitle>
            <Button
              size="sm"
              onClick={() => setUploadVersionOpen(true)}
              variant="outline"
            >
              <Upload className="mr-2 h-4 w-4" />
              Nova Versão
            </Button>
          </CardHeader>
          <CardContent>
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
                      <div className="flex items-center gap-2">
                        <Badge variant={index === 0 ? "default" : "secondary"}>
                          v{version.versionNumber}
                        </Badge>
                        {index === 0 && <Badge variant="outline">Atual</Badge>}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setPreviewVersion({
                              storageFileId: version.storageFile.id,
                              mimeType: version.storageFile.mimeType,
                              fileName: version.storageFile.originalName,
                            })
                          }
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            handleDownload(
                              version.storageFile.id,
                              version.storageFile.originalName
                            )
                          }
                          disabled={
                            downloadingVersionId === version.storageFile.id
                          }
                        >
                          {downloadingVersionId === version.storageFile.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Download className="h-4 w-4" />
                          )}
                        </Button>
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
                        })}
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
          </CardContent>
        </Card>
      )}

      {/* Metadata */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Calendar className="h-4 w-4" />
            Informações
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <span className="text-sm font-medium">Criado por</span>
            <p className="text-sm text-muted-foreground">
              {selectedNode.createdBy.firstName}{" "}
              {selectedNode.createdBy.lastName}
            </p>
            <p className="text-xs text-muted-foreground">
              {selectedNode.createdBy.email}
            </p>
          </div>
          <div>
            <span className="text-sm font-medium">Criado em</span>
            <p className="text-sm text-muted-foreground">
              {formatDistanceToNow(new Date(selectedNode.createdAt), {
                addSuffix: true,
                locale: ptBR,
              })}
            </p>
          </div>
          <div>
            <span className="text-sm font-medium">Atualizado em</span>
            <p className="text-sm text-muted-foreground">
              {formatDistanceToNow(new Date(selectedNode.updatedAt), {
                addSuffix: true,
                locale: ptBR,
              })}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Children count - only for folders */}
      {selectedNode.type === "folder" && selectedNode.children && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Conteúdo</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {selectedNode.children.length}{" "}
              {selectedNode.children.length === 1 ? "item" : "itens"}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Preview Dialog */}
      {previewVersion && (
        <DocumentPreviewDialog
          open={!!previewVersion}
          onOpenChange={(open) => !open && setPreviewVersion(null)}
          storageFileId={previewVersion.storageFileId}
          mimeType={previewVersion.mimeType}
          fileName={previewVersion.fileName}
        />
      )}

      {/* Upload Version Dialog */}
      {selectedNode.type === "document" && (
        <UploadVersionDialog
          open={uploadVersionOpen}
          onOpenChange={setUploadVersionOpen}
          organizationId={orgId as string}
          documentId={selectedNode.id}
          documentName={selectedNode.name}
        />
      )}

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
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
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
    </div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 Bytes";
  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
}
