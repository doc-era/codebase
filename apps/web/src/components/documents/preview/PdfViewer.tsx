"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import { DocumentComment, PdfAnnotation } from "@/types/comment";

interface PdfViewerProps {
  url: string;
  fileName: string;
  comments?: DocumentComment[];
  onAnnotationClick?: (commentId: string) => void;
  onAnnotationCreate?: (annotation: Omit<PdfAnnotation, "color">) => void;
  focusedCommentId?: string | null;
  onPageChange?: (page: number) => void;
  onReady?: (goToPage: (page: number) => void) => void;
}

// Dynamically import the client component with no SSR
const PdfViewerClient = dynamic(
  () => import("./PdfViewerClient").then((mod) => mod.PdfViewerClient),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    ),
  }
);

export function PdfViewer({
  url,
  comments,
  onAnnotationClick,
  onAnnotationCreate,
  focusedCommentId,
  onPageChange,
  onReady,
}: PdfViewerProps) {
  return (
    <PdfViewerClient
      url={url}
      comments={comments}
      onAnnotationClick={onAnnotationClick}
      onAnnotationCreate={onAnnotationCreate}
      focusedCommentId={focusedCommentId}
      onPageChange={onPageChange}
      onReady={onReady}
    />
  );
}
