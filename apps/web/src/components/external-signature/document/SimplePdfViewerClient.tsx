"use client";

import { useState } from "react";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { useTranslations } from "next-intl";
import { Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Document, Page } from "react-pdf";
// Side effect: points PDF.js at the locally served worker.
import "@/lib/pdf-worker";


interface SimplePdfViewerClientProps {
  url: string;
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
    <div className="flex items-center justify-center gap-2 sm:gap-4 bg-muted px-3 py-2 rounded-lg">
      <Button
        variant="outline"
        size="sm"
        onClick={goToPrevPage}
        disabled={pageNumber <= 1}
        className="h-8 w-8 sm:h-9 sm:w-auto sm:px-3"
      >
        <ChevronLeft className="h-4 w-4" />
        <span className="hidden sm:inline ml-1">{t("signing.viewer.previous")}</span>
      </Button>

      <span className="text-xs sm:text-sm text-muted-foreground whitespace-nowrap">
        {t("signing.viewer.page", { page: pageNumber, total: numPages })}
      </span>

      <Button
        variant="outline"
        size="sm"
        onClick={goToNextPage}
        disabled={pageNumber >= numPages}
        className="h-8 w-8 sm:h-9 sm:w-auto sm:px-3"
      >
        <span className="hidden sm:inline mr-1">{t("signing.viewer.next")}</span>
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
};

export function SimplePdfViewerClient({ url }: SimplePdfViewerClientProps) {
  const t = useTranslations();
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [pageWidth, setPageWidth] = useState<number>(0);
  const [pageHeight, setPageHeight] = useState<number>(0);
  const [_isPageLoading, setIsPageLoading] = useState<boolean>(true);

  // Calculate responsive width
  const renderedWidth =
    typeof window !== "undefined"
      ? Math.min(window.innerWidth - 32, 800) // 32px for padding on mobile
      : 800;

  // Calculate rendered height based on aspect ratio
  const _renderedHeight =
    pageWidth > 0 && pageHeight > 0
      ? (renderedWidth / pageWidth) * pageHeight
      : 0;

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    setPageNumber(1);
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
    setPageNumber((prev) => Math.max(prev - 1, 1));
  };

  const goToNextPage = () => {
    setIsPageLoading(true);
    setPageNumber((prev) => Math.min(prev + 1, numPages));
  };

  return (
    <div className="flex flex-col items-center gap-3 w-full h-full overflow-auto">
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 py-2">
        <PageManager
          numPages={numPages}
          pageNumber={pageNumber}
          goToPrevPage={goToPrevPage}
          goToNextPage={goToNextPage}
        />
      </div>

      <Document
        file={url}
        onLoadSuccess={onDocumentLoadSuccess}
        loading={
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        }
        error={
          <Alert variant="destructive" className="mx-4">
            <AlertDescription>
              {t("signing.errors.pdfLoad")}
            </AlertDescription>
          </Alert>
        }
      >
        <div className="relative inline-block max-w-full px-2 sm:px-4">
          <Page
            pageNumber={pageNumber}
            renderTextLayer={true}
            renderAnnotationLayer={false}
            className="border rounded-lg shadow-sm"
            width={renderedWidth}
            onLoadSuccess={onPageLoadSuccess}
            loading={
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            }
          />
        </div>
      </Document>
    </div>
  );
}
