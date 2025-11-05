"use client";

import { useState } from "react";
import { Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Document, Page, pdfjs } from "react-pdf";

// Configure PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface PdfViewerClientProps {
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
        Página {pageNumber} de {numPages}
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

export function PdfViewerClient({ url }: PdfViewerClientProps) {
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    setPageNumber(1);
  };

  const goToPrevPage = () => {
    setPageNumber((prev) => Math.max(prev - 1, 1));
  };

  const goToNextPage = () => {
    setPageNumber((prev) => Math.min(prev + 1, numPages));
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <PageManager
        numPages={numPages}
        pageNumber={pageNumber}
        goToPrevPage={goToPrevPage}
        goToNextPage={goToNextPage}
      />
      <Document
        file={url}
        onLoadSuccess={onDocumentLoadSuccess}
        loading={
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        }
        error={
          <Alert variant="destructive">
            <AlertDescription>
              Erro ao carregar PDF. Tente novamente.
            </AlertDescription>
          </Alert>
        }
      >
        <Page
          pageNumber={pageNumber}
          renderTextLayer={false}
          renderAnnotationLayer={false}
          className="border rounded-lg shadow-sm"
          width={
            typeof window !== "undefined"
              ? Math.min(window.innerWidth * 0.85, 1200)
              : 1200
          }
        />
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
