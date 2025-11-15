"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Download, Eye, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useGetSignedUrl } from "@/hooks/api/storage/use-get-signed-url.query";
import { useDownloadFileMutation } from "@/hooks/api/storage/use-download-file.mutation";
import { useMembersQuery } from "@/hooks/api/organizations/use-members.query";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { CommentsSidebar } from "../comments/CommentsSidebar";
import { PdfViewer } from "./PdfViewer";
import { useListCommentsQuery } from "@/hooks/api/documents/comments";
import { PdfAnnotation } from "@/types/comment";

interface DocumentPreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  storageFileId: string;
  mimeType: string;
  fileName: string;
  // Optional props for comments functionality
  versionId?: string;
  versionNumber?: number;
  orgId?: string;
  documentId?: string;
  documentName?: string;
}

export function DocumentPreviewDialog({
  open,
  onOpenChange,
  storageFileId,
  mimeType,
  fileName,
  versionId,
  versionNumber,
  orgId,
  documentId,
  documentName,
}: DocumentPreviewDialogProps) {
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [currentMemberId, setCurrentMemberId] = useState<string>("");
  const [focusedCommentId, setFocusedCommentId] = useState<string | null>(null);
  const [pendingAnnotation, setPendingAnnotation] = useState<Omit<
    PdfAnnotation,
    "color"
  > | null>(null);
  const [currentPdfPage, setCurrentPdfPage] = useState<number>(1);
  const goToPageRef = useRef<((page: number) => void) | null>(null);

  const { data, isLoading, isError } = useGetSignedUrl({
    storageFileId,
    enabled: open,
  });

  // Check if comments feature is enabled (all required props present)
  const hasCommentsFeature = !!(
    versionId &&
    orgId &&
    documentId &&
    documentName
  );

  // Fetch comments for this version (only if feature is enabled)
  const { data: commentsData } = useListCommentsQuery({
    organizationId: orgId || "",
    documentId: documentId || "",
    documentVersionId: versionId,
    isResolved: undefined,
    limit: 100,
  });

  const downloadMutation = useDownloadFileMutation();

  // Fetch organization members for comments (only if feature is enabled)
  const { data: membersData } = useMembersQuery({
    orgId: orgId!,
    page: 1,
    limit: 100,
    enabled: hasCommentsFeature && open,
  });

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

  // Find current member ID from members list
  useEffect(() => {
    if (membersData && currentUserId) {
      const currentMember = membersData.data.find(
        (member) => member.user.id === currentUserId
      );
      if (currentMember) {
        setCurrentMemberId(currentMember.id);
      }
    }
  }, [membersData, currentUserId]);

  // Handle annotation click from sidebar or PDF
  const handleAnnotationClick = useCallback((commentId: string) => {
    setFocusedCommentId(commentId);
    
    // Find the comment and navigate to its page
    const comment = commentsData?.comments.find((c) => c.id === commentId);
    if (comment?.annotation?.page && goToPageRef.current) {
      goToPageRef.current(comment.annotation.page);
    }
    
    // Clear focus after a delay
    setTimeout(() => setFocusedCommentId(null), 2000);
  }, [commentsData]);

  // Handle annotation creation from PDF
  const handleAnnotationCreate = useCallback(
    (annotation: Omit<PdfAnnotation, "color">) => {
      setPendingAnnotation(annotation);
      // Clear after some time if not used
      setTimeout(() => setPendingAnnotation(null), 60000);
    },
    []
  );

  // Handle PDF ready - store the goToPage function
  const handlePdfReady = useCallback((goToPage: (page: number) => void) => {
    goToPageRef.current = goToPage;
  }, []);

  const isPdf = mimeType === "application/pdf";
  const isImage = mimeType.startsWith("image/");
  const canPreview = isPdf || isImage;

  const handleDownload = async () => {
    try {
      // Fetch a fresh signed URL for download
      const downloadData = await downloadMutation.mutateAsync(storageFileId);

      const link = document.createElement("a");
      link.href = downloadData.url;
      link.download = fileName;
      link.target = "_blank";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Failed to download file:", error);
      // Error is already handled by the mutation's onError
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!max-w-[95vw] !w-[95vw] !h-[95vh] max-h-[95vh] p-0 gap-0 overflow-hidden">
        <div className="flex flex-col h-full overflow-hidden">
          <DialogHeader className="px-6 py-4 border-b flex-shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5" />
              Preview do Documento
              {versionNumber ? ` - Versão ${versionNumber}` : ""}
            </DialogTitle>
            <DialogDescription>{fileName}</DialogDescription>
          </DialogHeader>

          <div className="flex flex-1 overflow-hidden min-h-0">
            {/* Left side - Document Preview */}
            <div
              className={`${hasCommentsFeature ? "flex-[65] border-r" : "flex-1"} flex flex-col min-h-0`}
            >
              <div className="flex-1 overflow-auto p-4 min-h-0">
                {isLoading && (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                )}

                {isError && (
                  <Alert variant="destructive">
                    <AlertDescription>
                      Erro ao carregar preview. Tente novamente.
                    </AlertDescription>
                  </Alert>
                )}

                {data?.url && !canPreview && (
                  <Alert>
                    <AlertDescription>
                      Preview não disponível para este tipo de arquivo. Use o
                      botão abaixo para fazer o download.
                    </AlertDescription>
                  </Alert>
                )}

                {data?.url && isPdf && (
                  <PdfViewer
                    url={data.url}
                    fileName={fileName}
                    comments={
                      hasCommentsFeature ? commentsData?.comments || [] : []
                    }
                    onAnnotationClick={
                      hasCommentsFeature ? handleAnnotationClick : undefined
                    }
                    onAnnotationCreate={
                      hasCommentsFeature ? handleAnnotationCreate : undefined
                    }
                    focusedCommentId={
                      hasCommentsFeature ? focusedCommentId : undefined
                    }
                    onPageChange={
                      hasCommentsFeature ? setCurrentPdfPage : undefined
                    }
                    onReady={hasCommentsFeature ? handlePdfReady : undefined}
                  />
                )}

                {data?.url && isImage && (
                  <div className="flex items-center justify-center h-full">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={data.url}
                      alt={fileName}
                      className="max-w-full max-h-full object-contain rounded-lg"
                    />
                  </div>
                )}
              </div>

              <DialogFooter className="px-4 py-3 border-t bg-muted/50 flex-shrink-0">
                <Button variant="outline" onClick={() => onOpenChange(false)}>
                  Fechar
                </Button>

                <OrganizationPermissionGuard permission="documents.download">
                  <Button
                    onClick={handleDownload}
                    disabled={downloadMutation.isPending}
                  >
                    {downloadMutation.isPending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Download className="mr-2 h-4 w-4" />
                    )}
                    Baixar
                  </Button>
                </OrganizationPermissionGuard>
              </DialogFooter>
            </div>

            {/* Right side - Comments (only shown when feature is enabled) */}
            {hasCommentsFeature && (
              <div className="flex-[35] flex flex-col min-h-0">
                <CommentsSidebar
                  organizationId={orgId!}
                  documentId={documentId!}
                  documentName={documentName!}
                  versionId={versionId!}
                  versionNumber={versionNumber!}
                  currentUserId={currentUserId}
                  currentMemberId={currentMemberId}
                  members={
                    membersData?.data.map((member) => ({
                      id: member.id,
                      name: `${member.user.firstName} ${member.user.lastName}`,
                      email: member.user.email,
                    })) || []
                  }
                  showCloseButton={false}
                  onAnnotationClick={handleAnnotationClick}
                  focusedCommentId={focusedCommentId}
                  pendingAnnotation={pendingAnnotation}
                  currentPdfPage={isPdf ? currentPdfPage : undefined}
                />
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
