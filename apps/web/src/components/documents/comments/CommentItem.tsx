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
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CommentEditor } from "./CommentEditor";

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

  // Render comment content with mentions
  const renderContent = (content: string) => {
    const parts: React.ReactNode[] = [];
    let lastIndex = 0;
    const mentionRegex = /@\[([^\]]+)\]\(([^)]+)\)/g;
    let match;

    while ((match = mentionRegex.exec(content)) !== null) {
      // Add text before mention
      if (match.index > lastIndex) {
        const textBefore = content.slice(lastIndex, match.index);
        parts.push(
          <span
            key={`text-${lastIndex}`}
            dangerouslySetInnerHTML={{ __html: formatMarkdown(textBefore) }}
          />
        );
      }

      // Add mention
      parts.push(
        <span
          key={`mention-${match.index}`}
          className="text-primary font-medium"
        >
          @{match[1]}
        </span>
      );

      lastIndex = match.index + match[0].length;
    }

    // Add remaining text after last mention
    if (lastIndex < content.length) {
      const textAfter = content.slice(lastIndex);
      parts.push(
        <span
          key={`text-${lastIndex}`}
          dangerouslySetInnerHTML={{ __html: formatMarkdown(textAfter) }}
        />
      );
    }

    return parts;
  };

  // Format markdown (bold, italic)
  const formatMarkdown = (text: string) => {
    let formatted = text;
    // Bold
    formatted = formatted.replace(
      /\*\*(.*?)\*\*/g,
      (_, text) => `<strong>${text}</strong>`
    );
    // Italic
    formatted = formatted.replace(
      /\*(.*?)\*/g,
      (_, text) => `<em>${text}</em>`
    );
    return formatted;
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
                locale: ptBR,
              })}
            </span>
            {comment.isResolved && (
              <Badge variant="secondary" className="text-xs">
                <CheckCircle2 className="h-3 w-3 mr-1" />
                Resolvido
              </Badge>
            )}
            {comment.createdAt !== comment.updatedAt && (
              <span className="text-xs text-muted-foreground">(editado)</span>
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
                    Anotação na página {comment.annotation.page}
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
                      Ver no documento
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
                placeholder="Edite seu comentário..."
                submitLabel="Salvar"
                isSubmitting={isEditing}
                members={members}
                showCancel
              />
            </div>
          ) : (
            <div className="text-sm text-foreground whitespace-pre-wrap break-words">
              {renderContent(comment.content)}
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
                  Responder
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
                    {comment.repliesCount}{" "}
                    {comment.repliesCount === 1 ? "resposta" : "respostas"}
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
                  {isResolving ? "Resolvendo..." : "Resolver"}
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
                  Editar
                </DropdownMenuItem>
              )}
              {canDelete && onDelete && (
                <DropdownMenuItem
                  onClick={() => setShowDeleteDialog(true)}
                  className="text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Deletar
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {comment.isResolved && comment.resolvedBy && (
        <div className="text-xs text-muted-foreground ml-11">
          Resolvido por {comment.resolvedBy.name}
        </div>
      )}

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Deletar comentário?</AlertDialogTitle>
            <AlertDialogDescription>
              {comment.repliesCount && comment.repliesCount > 0
                ? "Este comentário tem respostas. Ele será marcado como deletado em vez de ser removido permanentemente."
                : "Esta ação não pode ser desfeita. O comentário será removido permanentemente."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? "Deletando..." : "Deletar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
