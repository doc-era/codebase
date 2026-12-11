"use client";

import { useState, useRef, useEffect } from "react";
import { useTranslations } from "next-intl";
import { CommentThread } from "./CommentThread";
import { CommentEditor } from "./CommentEditor";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { X, MessageSquare, ArrowUpDown } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useListCommentsQuery,
  useCreateCommentMutation,
} from "@/hooks/api/documents/comments";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { PdfAnnotation } from "@/types/comment";
import { PanelError } from "@/components/de";

interface Member {
  id: string;
  name: string;
  email: string;
}

interface CommentsSidebarProps {
  organizationId: string;
  documentId: string;
  documentName: string;
  versionId: string;
  versionNumber: number;
  currentUserId: string;
  currentMemberId: string;
  members?: Member[];
  onClose?: () => void;
  showCloseButton?: boolean;
  onAnnotationClick?: (commentId: string) => void;
  focusedCommentId?: string | null;
  pendingAnnotation?: Omit<PdfAnnotation, "color"> | null;
  currentPdfPage?: number;
}

export function CommentsSidebar({
  organizationId,
  documentId,
  documentName,
  versionId,
  versionNumber,
  currentUserId,
  currentMemberId,
  members = [],
  onClose,
  showCloseButton = true,
  onAnnotationClick,
  focusedCommentId,
  pendingAnnotation,
  currentPdfPage,
}: CommentsSidebarProps) {
  const t = useTranslations();
  const [activeTab, setActiveTab] = useState<"all" | "unresolved" | "resolved">(
    "all"
  );
  const [scopeTab, setScopeTab] = useState<"document" | "page">("document");
  const [sortOrder, setSortOrder] = useState<"DESC" | "ASC">("DESC");
  const [newCommentContent, setNewCommentContent] = useState("");
  const commentRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const commentEditorRef = useRef<{ focus: () => void }>(null);

  // Scroll to focused comment
  useEffect(() => {
    if (focusedCommentId && commentRefs.current.has(focusedCommentId)) {
      const element = commentRefs.current.get(focusedCommentId);
      element?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [focusedCommentId]);

  // Focus comment editor when annotation is created
  useEffect(() => {
    if (pendingAnnotation && commentEditorRef.current) {
      commentEditorRef.current.focus();
    }
  }, [pendingAnnotation]);

  // Build query params based on active tab - always include version
  const queryParams = {
    organizationId,
    documentId,
    documentVersionId: versionId,
    isResolved: activeTab === "all" ? undefined : activeTab === "resolved",
    page: 1,
    limit: 50,
    sortBy: "createdAt" as const,
    sortOrder,
  };

  const { data: commentsData, isLoading, isError, refetch, isRefetching } = useListCommentsQuery(queryParams);
  const createCommentMutation = useCreateCommentMutation();

  // Filter comments by page if in page scope
  const filteredComments = (() => {
    const allComments = commentsData?.comments || [];
    if (scopeTab === "page" && currentPdfPage !== undefined) {
      return allComments.filter(
        (comment) => comment.annotation?.page === currentPdfPage
      );
    }
    return allComments;
  })();

  const handleCreateComment = async () => {
    if (!newCommentContent.trim()) return;

    await createCommentMutation.mutateAsync({
      organizationId,
      documentId,
      content: newCommentContent,
      documentVersionId: versionId,
      annotation: pendingAnnotation || undefined,
    });

    setNewCommentContent("");
  };

  const totalComments = commentsData?.pagination.total || 0;
  const filteredTotalComments = filteredComments.length;

  return (
    <div className="flex h-full flex-col bg-background overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b px-4 py-3 flex-shrink-0">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5" />
          <div>
            <h3 className="font-semibold">{t("documents.comments.sidebar.title")}</h3>
            <p className="text-xs text-muted-foreground">
              {t("documents.comments.sidebar.documentVersion", { name: documentName, version: versionNumber })}
            </p>
          </div>
        </div>
        {showCloseButton && onClose && (
          <Button variant="ghost" size="sm" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Scope Tabs */}
      <div className="border-b px-4 py-3 flex-shrink-0">
        <Tabs
          value={scopeTab}
          onValueChange={(v) => setScopeTab(v as typeof scopeTab)}
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="document">{t("documents.comments.sidebar.scopeDocument")}</TabsTrigger>
            <TabsTrigger value="page" disabled={currentPdfPage === undefined}>
              {t("documents.comments.sidebar.scopePage")}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Sort Control */}
      <div className="border-b px-4 py-3 flex-shrink-0">
        <div className="flex items-center gap-2">
          <ArrowUpDown className="h-4 w-4 text-muted-foreground" />
          <Select
            value={sortOrder}
            onValueChange={(v) => setSortOrder(v as typeof sortOrder)}
          >
            <SelectTrigger className="h-8 text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="DESC">{t("documents.comments.sidebar.sortNewest")}</SelectItem>
              <SelectItem value="ASC">{t("documents.comments.sidebar.sortOldest")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Status Filters */}
      <div className="border-b px-4 py-3 flex-shrink-0">
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as typeof activeTab)}
        >
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="all">{t("documents.comments.sidebar.filterAll")}</TabsTrigger>
            <TabsTrigger value="unresolved">{t("documents.comments.sidebar.filterOpen")}</TabsTrigger>
            <TabsTrigger value="resolved">{t("documents.comments.sidebar.filterResolved")}</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* New Comment Editor */}
      <OrganizationPermissionGuard permission="comments.create">
        <div className="border-b px-4 py-3 flex-shrink-0">
          <CommentEditor
            ref={commentEditorRef}
            value={newCommentContent}
            onChange={setNewCommentContent}
            onSubmit={handleCreateComment}
            placeholder={t("documents.comments.sidebar.placeholder")}
            submitLabel={t("documents.comments.sidebar.submit")}
            isSubmitting={createCommentMutation.isPending}
            members={members}
          />
        </div>
      </OrganizationPermissionGuard>

      {/* Comments List */}
      <div className="flex-1 overflow-hidden">
        <ScrollArea className="h-full" ref={scrollAreaRef}>
          <div className="px-4 py-4 space-y-4">
            {isLoading ? (
              <>
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="space-y-2">
                    <div className="flex items-start gap-3">
                      <Skeleton className="h-8 w-8 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-16 w-full" />
                      </div>
                    </div>
                  </div>
                ))}
              </>
            ) : isError && !commentsData ? (
              <PanelError title={t("documents.comments.sidebar.loadError")} onRetry={refetch} retrying={isRefetching} />
            ) : filteredComments.length > 0 ? (
              <>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm text-muted-foreground">
                    {scopeTab === "page" && currentPdfPage !== undefined ? (
                      t("documents.comments.sidebar.countPage", {
                        count: filteredTotalComments,
                        page: currentPdfPage,
                      })
                    ) : (
                      t("documents.comments.sidebar.count", {
                        count: totalComments,
                      })
                    )}
                  </span>
                </div>

                {filteredComments.map((comment) => (
                  <div
                    key={comment.id}
                    ref={(el) => {
                      if (el) {
                        commentRefs.current.set(comment.id, el);
                      } else {
                        commentRefs.current.delete(comment.id);
                      }
                    }}
                    className={
                      focusedCommentId === comment.id
                        ? "ring-2 ring-primary rounded-lg"
                        : ""
                    }
                  >
                    <CommentThread
                      comment={comment}
                      organizationId={organizationId}
                      documentId={documentId}
                      currentUserId={currentUserId}
                      currentMemberId={currentMemberId}
                      members={members}
                      onAnnotationClick={onAnnotationClick}
                    />
                  </div>
                ))}
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <MessageSquare className="h-12 w-12 text-muted-foreground mb-4" />
                <h4 className="font-semibold mb-1">{t("documents.comments.sidebar.emptyTitle")}</h4>
                <p className="text-sm text-muted-foreground mb-4">
                  {scopeTab === "page" && currentPdfPage !== undefined ? (
                    t("documents.comments.sidebar.emptyPage")
                  ) : (
                    t("documents.comments.sidebar.emptyDocument")
                  )}
                </p>
              </div>
            )}
          </div>
        </ScrollArea>
      </div>

      {/* Footer */}
      <div className="border-t px-4 py-2 text-xs text-muted-foreground flex-shrink-0">
        <p>{t("documents.comments.sidebar.mentionHint")}</p>
      </div>
    </div>
  );
}
