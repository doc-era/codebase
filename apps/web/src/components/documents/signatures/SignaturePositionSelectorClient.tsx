"use client";

import { useState, useRef, useEffect } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import { Loader2, ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SignaturePosition } from "@/types/signature";

// Configure PDF.js worker
pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface SignaturePositionSelectorClientProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pdfUrl: string;
  signerName: string;
  initialPosition?: SignaturePosition;
  onConfirm: (position: SignaturePosition) => void;
}

const DEFAULT_WIDTH = 200;
const DEFAULT_HEIGHT = 100;

export function SignaturePositionSelectorClient({
  open,
  onOpenChange,
  pdfUrl,
  signerName,
  initialPosition,
  onConfirm,
}: SignaturePositionSelectorClientProps) {
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(
    initialPosition?.pageNumber || 1
  );
  const [pageWidth, setPageWidth] = useState<number>(0);
  const [pageHeight, setPageHeight] = useState<number>(0);
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState<{ x: number; y: number }>({
    x: initialPosition?.x || 50,
    y: initialPosition?.y || 50,
  });
  const [signatureSize] = useState({
    width: initialPosition?.width || DEFAULT_WIDTH,
    height: initialPosition?.height || DEFAULT_HEIGHT,
  });

  const pageContainerRef = useRef<HTMLDivElement>(null);

  const onDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    if (!initialPosition) {
      setPageNumber(1);
    }
  };

  const onPageLoadSuccess = (page: any) => {
    const viewport = page.getViewport({ scale: 1 });
    setPageWidth(viewport.width);
    setPageHeight(viewport.height);
  };

  const goToPrevPage = () => {
    setPageNumber((prev) => Math.max(prev - 1, 1));
  };

  const goToNextPage = () => {
    setPageNumber((prev) => Math.min(prev + 1, numPages));
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      // Clicked on page, not on signature box
      const container = pageContainerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      setPosition({ x, y });
    } else {
      setIsDragging(true);
    }
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!isDragging) return;

    const container = pageContainerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    let x = e.clientX - rect.left - signatureSize.width / 2;
    let y = e.clientY - rect.top - signatureSize.height / 2;

    // Constrain to page bounds
    x = Math.max(0, Math.min(x, rect.width - signatureSize.width));
    y = Math.max(0, Math.min(y, rect.height - signatureSize.height));

    setPosition({ x, y });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  useEffect(() => {
    if (isDragging) {
      window.addEventListener("mousemove", handleMouseMove);
      window.addEventListener("mouseup", handleMouseUp);
      return () => {
        window.removeEventListener("mousemove", handleMouseMove);
        window.removeEventListener("mouseup", handleMouseUp);
      };
    }
  }, [isDragging]);

  const handleConfirm = () => {
    if (!pageContainerRef.current || pageWidth === 0 || pageHeight === 0)
      return;

    const container = pageContainerRef.current;
    const rect = container.getBoundingClientRect();

    // Convert pixels to PDF points (scale from rendered size to actual PDF size)
    const scaleX = pageWidth / rect.width;
    const scaleY = pageHeight / rect.height;

    // Convert coordinates from top-left (DOM) to bottom-left (PDF)
    const pdfX = position.x * scaleX;
    const pdfY = pageHeight - (position.y + signatureSize.height) * scaleY;

    // Calculate scaled dimensions
    const scaledWidth = signatureSize.width * scaleX;
    const scaledHeight = signatureSize.height * scaleY;

    // Ensure minimum dimensions (backend validation: width >= 50, height >= 30)
    const finalWidth = Math.max(50, Math.round(scaledWidth * 100) / 100);
    const finalHeight = Math.max(30, Math.round(scaledHeight * 100) / 100);

    const finalPosition: SignaturePosition = {
      pageNumber,
      x: Math.round(pdfX * 100) / 100,
      y: Math.round(pdfY * 100) / 100,
      width: finalWidth,
      height: finalHeight,
    };

    onConfirm(finalPosition);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!max-w-[95vw] !w-[95vw] h-[95vh] max-h-[95vh] flex flex-col p-0">
        <div className="p-6 pb-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              Posicionar Assinatura - {signerName}
            </DialogTitle>
            <DialogDescription>
              Clique ou arraste para posicionar a assinatura no documento
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex-1 overflow-auto flex flex-col items-center gap-4 px-6">
          {/* Page Navigator */}
          <div className="flex items-center gap-2 sticky top-0 bg-background z-10 py-2">
            <Button
              variant="outline"
              size="sm"
              onClick={goToPrevPage}
              disabled={pageNumber <= 1}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm min-w-[100px] text-center">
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

          {/* PDF with Signature Box */}
          <div className="relative">
            <Document
              file={pdfUrl}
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
              <div
                ref={pageContainerRef}
                className="relative cursor-crosshair"
                onMouseDown={handleMouseDown}
              >
                <Page
                  pageNumber={pageNumber}
                  renderTextLayer={false}
                  renderAnnotationLayer={false}
                  className="border rounded-lg shadow-sm"
                  width={
                    typeof window !== "undefined"
                      ? Math.min(window.innerWidth * 0.85, 1400)
                      : 1400
                  }
                  onLoadSuccess={onPageLoadSuccess}
                />

                {/* Signature Box Overlay */}
                <div
                  className="absolute border-2 border-primary bg-primary/10 rounded cursor-move flex items-center justify-center"
                  style={{
                    left: `${position.x}px`,
                    top: `${position.y}px`,
                    width: `${signatureSize.width}px`,
                    height: `${signatureSize.height}px`,
                  }}
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    setIsDragging(true);
                  }}
                >
                  <div className="text-xs text-primary font-medium text-center p-2">
                    {signerName}
                  </div>
                </div>
              </div>
            </Document>
          </div>

          <Alert>
            <MapPin className="h-4 w-4" />
            <AlertDescription>
              <strong>Dica:</strong> Clique em qualquer parte da página para
              posicionar rapidamente, ou arraste a caixa para ajustar a posição.
            </AlertDescription>
          </Alert>
        </div>

        <div className="p-6 pt-4">
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button onClick={handleConfirm}>Confirmar Posição</Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
