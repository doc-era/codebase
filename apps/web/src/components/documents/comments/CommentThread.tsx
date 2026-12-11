"use client";

import { useState } from "react";
import { DocumentComment } from "@/types/comment";
import { CommentItem } from "./CommentItem";
import { CommentEditor } from "./CommentEditor";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { InlineError } from "@/components/de";
import {
  useCreateCommentMutation,
  useUpdateCommentMutation,
  useDeleteCommentMutation,
  useResolveCommentMutation,
  useCommentRepliesQuery,
} from "@/hooks/api/documents/comments";

interface Member {
  id: string;
  name: string;
  email: string;
}

interface CommentThreadProps {
  comment: DocumentComment;
  organizationId: string;
  documentId: string;
  currentUserId: string;
  currentMemberId: string;
  members?: Member[];
  onAnnotationClick?: (commentId: string) => void;
}

export function CommentThread({
  comment,
  organizationId,
  documentId,
  currentUserId,
  currentMemberId,
  members = [],
  onAnnotationClick,
}: CommentThreadProps) {
  const t = useTranslations();
  const [showReplies, setShowReplies] = useState(false);
  const [showReplyEditor, setShowReplyEditor] = useState(false);
  const [replyContent, setReplyContent] = useState("");

  // Queries and mutations
  const {
    data: repliesData,
    isLoading: loadingReplies,
    isError: repliesFailed,
    refetch: retryReplies,
    isRefetching: isRetryingReplies,
  } = useCommentRepliesQuery({
      organizationId,
      commentId: comment.id,
      enabled: showReplies,
    });

  const createCommentMutation = useCreateCommentMutation();
  const updateCommentMutation = useUpdateCommentMutation();
  const deleteCommentMutation = useDeleteCommentMutation();
  const resolveCommentMutation = useResolveCommentMutation();

  const handleReply = async () => {
    if (!replyContent.trim()) return;

    await createCommentMutation.mutateAsync({
      organizationId,
      documentId,
      content: replyContent,
      parentCommentId: comment.id,
    });

    setReplyContent("");
    setShowReplyEditor(false);
    if (!showReplies) {
      setShowReplies(true);
    }
  };

  const handleEdit = async (commentId: string, content: string) => {
    await updateCommentMutation.mutateAsync({
      organizationId,
      commentId,
      content,
      documentId,
    });
  };

  const handleDelete = async (
    commentId: string,
    parentCommentId?: string | null
  ) => {
    await deleteCommentMutation.mutateAsync({
      organizationId,
      commentId,
      documentId,
      parentCommentId,
    });
  };

  const handleResolve = async () => {
    await resolveCommentMutation.mutateAsync({
      organizationId,
      commentId: comment.id,
      documentId,
    });
  };

  const handleToggleReplies = () => {
    setShowReplies(!showReplies);
  };

  const canEditComment = (commentToCheck: DocumentComment) => {
    return commentToCheck.author.id === currentMemberId;
  };

  const canDeleteComment = (commentToCheck: DocumentComment) => {
    return commentToCheck.author.id === currentMemberId;
  };

  const replies = repliesData?.replies || [];

  return (
    <div className="space-y-3">
      <CommentItem
        comment={comment}
        currentUserId={currentUserId}
        members={members}
        onReply={() => setShowReplyEditor(true)}
        onEdit={(content) => handleEdit(comment.id, content)}
        onDelete={() => handleDelete(comment.id)}
        onResolve={handleResolve}
        onShowReplies={handleToggleReplies}
        onAnnotationClick={onAnnotationClick}
        isEditing={updateCommentMutation.isPending}
        isDeleting={deleteCommentMutation.isPending}
        isResolving={resolveCommentMutation.isPending}
        canEdit={canEditComment(comment)}
        canDelete={canDeleteComment(comment)}
        canResolve={!comment.isResolved}
      />

      {/* Replies Section */}
      {(showReplies || showReplyEditor) && (
        <div className="ml-11 space-y-3 border-l-2 border-muted pl-4">
          {showReplies && (
            <>
              {loadingReplies ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : repliesFailed ? (
                <InlineError onRetry={retryReplies} retrying={isRetryingReplies}>
                  {t("documents.comments.thread.repliesLoadError")}
                </InlineError>
              ) : replies.length > 0 ? (
                <div className="space-y-4">
                  {replies.map((reply) => (
                    <CommentItem
                      key={reply.id}
                      comment={reply}
                      currentUserId={currentUserId}
                      members={members}
                      onEdit={(content) => handleEdit(reply.id, content)}
                      onDelete={() => handleDelete(reply.id, comment.id)}
                      isEditing={updateCommentMutation.isPending}
                      isDeleting={deleteCommentMutation.isPending}
                      canEdit={canEditComment(reply)}
                      canDelete={canDeleteComment(reply)}
                      canResolve={false}
                    />
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {t("documents.comments.thread.noReplies")}
                </p>
              )}
            </>
          )}

          {/* Reply Editor */}
          {showReplyEditor && !comment.isResolved && (
            <div className="space-y-2">
              <CommentEditor
                value={replyContent}
                onChange={setReplyContent}
                onSubmit={handleReply}
                onCancel={() => {
                  setShowReplyEditor(false);
                  setReplyContent("");
                }}
                placeholder={t("documents.comments.thread.replyPlaceholder")}
                submitLabel={t("documents.comments.thread.reply")}
                isSubmitting={createCommentMutation.isPending}
                members={members}
                showCancel
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
