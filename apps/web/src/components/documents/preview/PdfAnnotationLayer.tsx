"use client";

import { DocumentComment } from "@/types/comment";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface PdfAnnotationLayerProps {
  comments: DocumentComment[];
  currentPage: number;
  pageWidth: number;
  pageHeight: number;
  onAnnotationClick: (commentId: string) => void;
  focusedCommentId?: string | null;
}

export function PdfAnnotationLayer({
  comments,
  currentPage,
  pageWidth,
  pageHeight,
  onAnnotationClick,
  focusedCommentId,
}: PdfAnnotationLayerProps) {
  // Filter comments that have annotations for current page
  const annotatedComments = comments.filter(
    (comment) => comment.annotation && comment.annotation.page === currentPage
  );

  if (annotatedComments.length === 0) {
    return null;
  }

  return (
    <div className="absolute inset-0 pointer-events-none">
      {annotatedComments.map((comment, index) => {
        if (!comment.annotation) return null;

        const isFocused = focusedCommentId === comment.id;
        const color =
          comment.annotation.color || getColorForStatus(comment.isResolved);

        return (
          <div key={comment.id}>
            {comment.annotation.rects.map((rect, rectIndex) => {
              // Scale coordinates to current page dimensions
              const scaledX = rect.x * pageWidth;
              const scaledY = rect.y * pageHeight;
              const scaledWidth = rect.width * pageWidth;
              const scaledHeight = rect.height * pageHeight;

              return (
                <TooltipProvider key={rectIndex}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div
                        className="absolute pointer-events-auto cursor-pointer transition-all hover:opacity-80"
                        style={{
                          left: `${scaledX}px`,
                          top: `${scaledY}px`,
                          width: `${scaledWidth}px`,
                          height: `${scaledHeight}px`,
                          backgroundColor: color,
                          opacity: isFocused ? 0.5 : 0.3,
                          border: isFocused ? `2px solid ${color}` : "none",
                          borderRadius: "2px",
                        }}
                        onClick={() => onAnnotationClick(comment.id)}
                      />
                    </TooltipTrigger>
                    <TooltipContent>
                      <div className="max-w-xs">
                        <p className="font-semibold text-xs mb-1">
                          {comment.commentNumber && `#${comment.commentNumber} - `}
                          {comment.author.name}
                        </p>
                        {comment.annotation && (
                          <p className="text-xs italic mb-2">
                            &quot;{comment.annotation.text.substring(0, 100)}
                            {comment.annotation.text.length > 100 ? "..." : ""}&quot;
                          </p>
                        )}
                        <p className="text-xs">{comment.content}</p>
                      </div>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              );
            })}

            {/* Numbered badge on first rect */}
            {comment.annotation && comment.annotation.rects.length > 0 && (
              <Badge
                className="absolute pointer-events-auto cursor-pointer"
                style={{
                  left: `${comment.annotation.rects[0].x * pageWidth}px`,
                  top: `${comment.annotation.rects[0].y * pageHeight - 12}px`,
                  backgroundColor: color,
                  color: "#000",
                  fontSize: "10px",
                  padding: "2px 6px",
                }}
                onClick={() => onAnnotationClick(comment.id)}
              >
                {comment.commentNumber || index + 1}
              </Badge>
            )}
          </div>
        );
      })}
    </div>
  );
}

function getColorForStatus(isResolved: boolean): string {
  return isResolved ? "#86efac" : "#fef08a"; // green-300 : yellow-200
}
