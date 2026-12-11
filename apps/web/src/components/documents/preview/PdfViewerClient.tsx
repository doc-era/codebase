"use client";

import { useState, useEffect, useCallback } from "react";

import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Document, Page } from "react-pdf";
// Side effect: points PDF.js at the locally served worker.
import "@/lib/pdf-worker";
import { DocumentComment, PdfAnnotation } from "@/types/comment";
import { PdfAnnotationLayer } from "./PdfAnnotationLayer";
import { PdfTextSelector } from "./PdfTextSelector";


interface PdfViewerClientProps {
  url: string;
  comments?: DocumentComment[];
  onAnnotationClick?: (commentId: string) => void;
  onAnnotationCreate?: (annotation: Omit<PdfAnnotation, "color">) => void;
  focusedCommentId?: string | null;
  onPageChange?: (page: number) => void;
  onReady?: (goToPage: (page: number) => void) => void;
}

const PageManager = ({
  numPages,
  pageNumber,
  goToPrevPage,
  goToNextPage,
}: {
  numPages: number;
  pageNumber: number;
  goToPrevPage: () => void;
  goToNextPage: () => void;
}) => {
  const t = useTranslations();
  if (numPages <= 1) return null;
  return (
    <div className="flex items-center gap-4 bg-muted px-4 py-2 rounded-lg">
      <Button
        variant="outline"
        size="sm"
        onClick={goToPrevPage}
        disabled={pageNumber <= 1}
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>

      <span className="text-sm text-muted-foreground">
        {t("documents.preview.pageOf", { page: pageNumber, total: numPages })}
      </span>

      <Button
        variant="outline"
        size="sm"
        onClick={goToNextPage}
        disabled={pageNumber >= numPages}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
};

export function PdfViewerClient({
  url,
  comments = [],
  onAnnotationClick,
  onAnnotationCreate,
  focusedCommentId,
  onPageChange,
  onReady,
}: PdfViewerClientProps) {
  const t = useTranslations();
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [pageWidth, setPageWidth] = useState<number>(0);
  const [pageHeight, setPageHeight] = useState<number>(0);
  const [isPageLoading, setIsPageLoading] = useState<boolean>(true);

  // Function to navigate to a specific page
  const goToPage = useCallback((page: number) => {
    if (page >= 1 && page <= numPages) {
      // Only reload if navigating to a different page
      if (page !== pageNumber) {
        setIsPageLoading(true);
        setPageNumber(page);
        onPageChange?.(page);
      }
      // If already on the page, just notify without reloading
      else {
        onPageChange?.(page);
      }
    }
  }, [numPages, pageNumber, onPageChange]);

  // Expose goToPage function when component is ready
  useEffect(() => {
    if (numPages > 0 && onReady) {
      onReady(goToPage);
    }
  }, [numPages, goToPage, onReady]);

  // Calculate rendered width (used consistently across all components)
  const renderedWidth =
    typeof window !== "undefined"
      ? Math.min(window.innerWidth * 0.55, 800)
      : 700;

  // Calculate rendered height based on aspect ratio
  const renderedHeight =
    pageWidth > 0 && pageHeight > 0
      ? (renderedWidth / pageWidth) * pageHeight
      : 0;

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    setPageNumber(1);
    onPageChange?.(1);
  };

  const onPageLoadSuccess = (page: {
    getViewport: (options: { scale: number }) => {
      width: number;
      height: number;
    };
  }) => {
    const viewport = page.getViewport({ scale: 1 });
    setPageWidth(viewport.width);
    setPageHeight(viewport.height);
    setIsPageLoading(false);
  };

  const goToPrevPage = () => {
    setIsPageLoading(true);
    setPageNumber((prev) => {
      const newPage = Math.max(prev - 1, 1);
      onPageChange?.(newPage);
      return newPage;
    });
  };

  const goToNextPage = () => {
    setIsPageLoading(true);
    setPageNumber((prev) => {
      const newPage = Math.min(prev + 1, numPages);
      onPageChange?.(newPage);
      return newPage;
    });
  };

  return (
    <div className="flex flex-col items-center gap-4 w-full h-full">
      <PageManager
        numPages={numPages}
        pageNumber={pageNumber}
        goToPrevPage={goToPrevPage}
        goToNextPage={goToNextPage}
      />
      <Document
        file={url}
        onLoadSuccess={onDocumentLoadSuccess}
        className="grow"
        loading={
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        }
        error={
          <Alert variant="destructive">
            <AlertDescription>
              {t("documents.preview.pdfError")}
            </AlertDescription>
          </Alert>
        }
      >
        <div className="relative inline-block max-w-full h-full">
          <Page
            pageNumber={pageNumber}
            renderTextLayer={true}
            renderAnnotationLayer={false}
            className="border rounded-lg shadow-sm h-full"
            width={renderedWidth}
            onLoadSuccess={onPageLoadSuccess}
          />

          {/* Annotation Layer - only render when page is fully loaded */}
          {!isPageLoading && renderedHeight > 0 && (
            <>
              <PdfAnnotationLayer
                comments={comments}
                currentPage={pageNumber}
                pageWidth={renderedWidth}
                pageHeight={renderedHeight}
                onAnnotationClick={onAnnotationClick || (() => {})}
                focusedCommentId={focusedCommentId}
              />

              {/* Text Selector */}
              {onAnnotationCreate && (
                <PdfTextSelector
                  pageNumber={pageNumber}
                  pageWidth={renderedWidth}
                  pageHeight={renderedHeight}
                  onAnnotationCreate={onAnnotationCreate}
                />
              )}
            </>
          )}
        </div>
      </Document>

      <PageManager
        numPages={numPages}
        pageNumber={pageNumber}
        goToPrevPage={goToPrevPage}
        goToNextPage={goToNextPage}
      />
    </div>
  );
}
