"use client";

import { useState } from "react";
import { DocumentComment } from "@/types/comment";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import {
  MessageSquare,
  MoreVertical,
  Edit2,
  Trash2,
  Check,
  CheckCircle2,
  FileText,
  MapPin,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { formatDistanceToNow } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { CommentEditor } from "./CommentEditor";
import { renderCommentContent } from "@/lib/safe-text";

interface Member {
  id: string;
  name: string;
  email: string;
}

interface CommentItemProps {
  comment: DocumentComment;
  currentUserId: string;
  members?: Member[];
  onReply?: () => void;
  onEdit?: (content: string) => void;
  onDelete?: () => void;
  onResolve?: () => void;
  onShowReplies?: () => void;
  onAnnotationClick?: (commentId: string) => void;
  isEditing?: boolean;
  isDeleting?: boolean;
  isResolving?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  canResolve?: boolean;
}

export function CommentItem({
  comment,
  members = [],
  onReply,
  onEdit,
  onDelete,
  onResolve,
  onShowReplies,
  onAnnotationClick,
  isEditing = false,
  isDeleting = false,
  isResolving = false,
  canEdit = false,
  canDelete = false,
  canResolve = true,
}: CommentItemProps) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const [editMode, setEditMode] = useState(false);
  const [editContent, setEditContent] = useState(comment.content);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const handleEdit = () => {
    if (onEdit) {
      onEdit(editContent);
      setEditMode(false);
    }
  };

  const handleCancelEdit = () => {
    setEditContent(comment.content);
    setEditMode(false);
  };

  const handleDelete = () => {
    if (onDelete) {
      onDelete();
      setShowDeleteDialog(false);
    }
  };

  // Get author initials
  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div
      className={`group relative space-y-2 ${comment.isResolved ? "opacity-60" : ""}`}
    >
      <div className="flex items-start gap-3">
        <Avatar className="h-8 w-8">
          <AvatarFallback className="text-xs">
            {getInitials(comment.author.name)}
          </AvatarFallback>
        </Avatar>

        <div className="flex-1 space-y-1">
          <div className="flex items-center gap-2">
            {comment.commentNumber && (
              <Badge variant="outline" className="text-xs font-mono">
                #{comment.commentNumber}
              </Badge>
            )}
            <span className="font-medium text-sm">{comment.author.name}</span>
            <span className="text-xs text-muted-foreground">
              {formatDistanceToNow(new Date(comment.createdAt), {
                addSuffix: true,
                locale: dateLocale,
              })}
            </span>
            {comment.isResolved && (
              <Badge variant="secondary" className="text-xs">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                {t("documents.comments.item.resolved")}
              </Badge>
            )}
            {comment.createdAt !== comment.updatedAt && (
              <span className="text-xs text-muted-foreground">{t("documents.comments.item.edited")}</span>
            )}
          </div>

          {/* Annotation Preview */}
          {comment.annotation && (
            <div className="mt-2 p-2 bg-muted/50 rounded-md border-l-2 border-primary">
              <div className="flex items-start gap-2">
                <FileText className="h-4 w-4 text-primary mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-muted-foreground mb-1">
                    {comment.commentNumber ? `#${comment.commentNumber} - ` : ""}
                    {t("documents.comments.item.annotationOnPage", { page: comment.annotation.page })}
                  </p>
                  <p className="text-sm italic line-clamp-2">
                    &quot;{comment.annotation.text}&quot;
                  </p>
                  {onAnnotationClick && (
                    <Button
                      variant="link"
                      size="sm"
                      className="h-auto p-0 text-xs mt-1"
                      onClick={() => onAnnotationClick(comment.id)}
                    >
                      <MapPin className="h-3 w-3 mr-1" />
                      {t("documents.comments.item.viewInDocument")}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}

          {editMode ? (
            <div className="mt-2">
              <CommentEditor
                value={editContent}
                onChange={setEditContent}
                onSubmit={handleEdit}
                onCancel={handleCancelEdit}
                placeholder={t("documents.comments.item.editPlaceholder")}
                submitLabel={t("documents.comments.item.save")}
                isSubmitting={isEditing}
                members={members}
                showCancel
              />
            </div>
          ) : (
            <div className="text-sm text-foreground whitespace-pre-wrap break-words">
              {renderCommentContent(comment.content)}
            </div>
          )}

          {!editMode && (
            <div className="flex items-center gap-2 mt-2">
              {onReply && !comment.isResolved && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs"
                  onClick={onReply}
                >
                  <MessageSquare className="h-3 w-3 mr-1" />
                  {t("documents.comments.item.reply")}
                </Button>
              )}

              {comment.repliesCount !== undefined &&
                comment.repliesCount > 0 &&
                onShowReplies && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs"
                    onClick={onShowReplies}
                  >
                    {t("documents.comments.item.replies", { count: comment.repliesCount })}
                  </Button>
                )}

              {!comment.isResolved && canResolve && onResolve && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-de-success hover:text-de-success"
                  onClick={onResolve}
                  disabled={isResolving}
                >
                  <Check className="h-3 w-3 mr-1" />
                  {isResolving ? t("documents.comments.item.resolving") : t("documents.comments.item.resolve")}
                </Button>
              )}
            </div>
          )}
        </div>

        {(canEdit || canDelete) && !editMode && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0 opacity-0 group-hover:opacity-100"
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canEdit && onEdit && (
                <DropdownMenuItem onClick={() => setEditMode(true)}>
                  <Edit2 className="h-4 w-4 mr-2" />
                  {t("documents.comments.item.edit")}
                </DropdownMenuItem>
              )}
              {canDelete && onDelete && (
                <DropdownMenuItem
                  onClick={() => setShowDeleteDialog(true)}
                  className="text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  {t("documents.comments.item.delete")}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {comment.isResolved && comment.resolvedBy && (
        <div className="text-xs text-muted-foreground ml-11">
          {t("documents.comments.item.resolvedBy", { name: comment.resolvedBy.name })}
        </div>
      )}

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("documents.comments.item.deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {comment.repliesCount && comment.repliesCount > 0
                ? t("documents.comments.item.deleteWithReplies")
                : t("documents.comments.item.deleteConfirm")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("documents.comments.item.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? t("documents.comments.item.deleting") : t("documents.comments.item.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
