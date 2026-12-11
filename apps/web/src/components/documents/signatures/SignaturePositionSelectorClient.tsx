"use client";

import { useState, useRef, useEffect } from "react";
import { Document, Page } from "react-pdf";
// Side effect: points PDF.js at the locally served worker.
import "@/lib/pdf-worker";
import {
  Loader2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  CheckCircle2,
  Circle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SignaturePosition } from "@/types/signature";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";


export interface SignerWithPosition {
  id: string;
  name: string;
  email: string;
  order: number;
  position?: SignaturePosition;
  color: string;
}

interface SignaturePositionSelectorClientProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pdfUrl: string;
  signers: SignerWithPosition[];
  onConfirm: (signersWithPositions: SignerWithPosition[]) => void;
}

const DEFAULT_WIDTH = 200;
const DEFAULT_HEIGHT = 100;

export function SignaturePositionSelectorClient({
  open,
  onOpenChange,
  pdfUrl,
  signers: initialSigners,
  onConfirm,
}: SignaturePositionSelectorClientProps) {
  const t = useTranslations();
  const [signers, setSigners] = useState<SignerWithPosition[]>(initialSigners);
  const [selectedSignerId, setSelectedSignerId] = useState<string | null>(
    initialSigners.length > 0 ? initialSigners[0].id : null
  );
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [pageWidth, setPageWidth] = useState<number>(0);
  const [pageHeight, setPageHeight] = useState<number>(0);
  const [isDragging, setIsDragging] = useState(false);
  const [draggedSignerId, setDraggedSignerId] = useState<string | null>(null);

  const pageContainerRef = useRef<HTMLDivElement>(null);

  // Update signers when initialSigners change
  useEffect(() => {
    setSigners(initialSigners);
    if (initialSigners.length > 0 && !selectedSignerId) {
      setSelectedSignerId(initialSigners[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialSigners]);

  const positionedCount = signers.filter((s) => s.position).length;
  const allPositioned = positionedCount === signers.length;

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
  };

  const goToPrevPage = () => {
    setPageNumber((prev) => Math.max(prev - 1, 1));
  };

  const goToNextPage = () => {
    setPageNumber((prev) => Math.min(prev + 1, numPages));
  };

  // Convert DOM coordinates to PDF coordinates
  const domToPdfCoords = (
    domX: number,
    domY: number,
    width: number,
    height: number
  ) => {
    if (!pageContainerRef.current) return null;

    const rect = pageContainerRef.current.getBoundingClientRect();
    const scaleX = pageWidth / rect.width;
    const scaleY = pageHeight / rect.height;

    const pdfX = domX * scaleX;
    const pdfY = pageHeight - (domY + height) * scaleY;

    return {
      x: Math.round(pdfX * 100) / 100,
      y: Math.round(pdfY * 100) / 100,
      width: Math.round(width * scaleX * 100) / 100,
      height: Math.round(height * scaleY * 100) / 100,
    };
  };

  // Convert PDF coordinates to DOM coordinates
  const pdfToDomCoords = (
    pdfX: number,
    pdfY: number,
    width: number,
    height: number
  ) => {
    if (!pageContainerRef.current) return null;

    const rect = pageContainerRef.current.getBoundingClientRect();
    const scaleX = pageWidth / rect.width;
    const scaleY = pageHeight / rect.height;

    const domX = pdfX / scaleX;
    const domY = (pageHeight - pdfY - height) / scaleY;

    return { x: domX, y: domY };
  };

  const handlePageClick = (e: React.MouseEvent) => {
    if (!selectedSignerId || !pageContainerRef.current) return;

    // Check if clicking on an existing signature box
    if ((e.target as HTMLElement).closest("[data-signature-box]")) {
      return;
    }

    const rect = pageContainerRef.current.getBoundingClientRect();
    const domX = e.clientX - rect.left;
    const domY = e.clientY - rect.top;

    const pdfCoords = domToPdfCoords(domX, domY, DEFAULT_WIDTH, DEFAULT_HEIGHT);
    if (!pdfCoords) return;

    // Update signer with new position
    setSigners((prev) =>
      prev.map((signer) =>
        signer.id === selectedSignerId
          ? { ...signer, position: { ...pdfCoords, pageNumber } }
          : signer
      )
    );
  };

  const handleSignatureBoxMouseDown = (
    e: React.MouseEvent,
    signerId: string
  ) => {
    e.stopPropagation();
    setIsDragging(true);
    setDraggedSignerId(signerId);
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!isDragging || !draggedSignerId || !pageContainerRef.current) return;

    const rect = pageContainerRef.current.getBoundingClientRect();
    let domX = e.clientX - rect.left - DEFAULT_WIDTH / 2;
    let domY = e.clientY - rect.top - DEFAULT_HEIGHT / 2;

    // Constrain to page bounds
    domX = Math.max(0, Math.min(domX, rect.width - DEFAULT_WIDTH));
    domY = Math.max(0, Math.min(domY, rect.height - DEFAULT_HEIGHT));

    const pdfCoords = domToPdfCoords(domX, domY, DEFAULT_WIDTH, DEFAULT_HEIGHT);
    if (!pdfCoords) return;

    setSigners((prev) =>
      prev.map((signer) =>
        signer.id === draggedSignerId
          ? { ...signer, position: { ...pdfCoords, pageNumber } }
          : signer
      )
    );
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setDraggedSignerId(null);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDragging]);

  const handleConfirm = () => {
    if (!allPositioned) return;
    onConfirm(signers);
    onOpenChange(false);
  };

  // Get signers on current page
  const signersOnCurrentPage = signers.filter(
    (s) => s.position && s.position.pageNumber === pageNumber
  );

  const instructions = t.rich("signing.sender.dialogs.position.instructions", {
    strong: (chunks) => <strong>{chunks}</strong>,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="!max-w-[95vw] !w-[95vw] h-[95vh] max-h-[95vh] flex flex-col p-0">
        <div className="p-6 pb-4 border-b">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              {t("signing.sender.dialogs.position.title")}
            </DialogTitle>
            <DialogDescription>
              {t("signing.sender.dialogs.position.description", {
                positioned: positionedCount,
                total: signers.length,
              })}
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="flex-1 flex overflow-hidden">
          {/* Left Sidebar - Signers List */}
          <div className="w-64 border-r flex flex-col">
            <div className="p-4 border-b bg-muted/30">
              <p className="text-sm font-medium">
                {t("signing.sender.dialogs.position.signers")}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {t("signing.sender.dialogs.position.clickToSelect")}
              </p>
            </div>
            <ScrollArea className="flex-1">
              <div className="p-2 space-y-2">
                {signers.map((signer) => (
                  <button
                    key={signer.id}
                    onClick={() => setSelectedSignerId(signer.id)}
                    className={cn(
                      "w-full p-3 rounded-lg border-2 text-left transition-all",
                      "hover:bg-muted/50",
                      selectedSignerId === signer.id
                        ? "border-primary bg-primary/5"
                        : "border-transparent"
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <div
                        className="w-4 h-4 rounded-full mt-0.5 flex-shrink-0"
                        style={{ backgroundColor: signer.color }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium truncate">
                            {signer.name}
                          </p>
                          {signer.position ? (
                            <CheckCircle2 className="h-4 w-4 text-de-success flex-shrink-0" />
                          ) : (
                            <Circle className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {signer.email}
                        </p>
                        {signer.position && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {t("signing.sender.dialogs.position.page", {
                              page: signer.position.pageNumber,
                            })}
                          </p>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </ScrollArea>
          </div>

          {/* Main Content - PDF Viewer */}
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Page Navigator */}
            <div className="flex items-center justify-center gap-2 p-4 border-b bg-muted/30">
              <Button
                variant="outline"
                size="sm"
                onClick={goToPrevPage}
                disabled={pageNumber <= 1}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm min-w-[120px] text-center font-medium">
                {t("signing.sender.dialogs.position.pageOf", {
                  page: pageNumber,
                  total: numPages,
                })}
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

            {/* PDF Content */}
            <div className="flex-1 overflow-auto flex flex-col items-center gap-4 p-6">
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
                        {t("signing.sender.dialogs.position.loadError")}
                      </AlertDescription>
                    </Alert>
                  }
                >
                  <div
                    ref={pageContainerRef}
                    className="relative cursor-crosshair"
                    onClick={handlePageClick}
                  >
                    <Page
                      pageNumber={pageNumber}
                      renderTextLayer={false}
                      renderAnnotationLayer={false}
                      className="border rounded-lg shadow-sm"
                      width={
                        typeof window !== "undefined"
                          ? Math.min(window.innerWidth * 0.65, 1200)
                          : 1200
                      }
                      onLoadSuccess={onPageLoadSuccess}
                    />

                    {/* Signature Boxes for current page */}
                    {signersOnCurrentPage.map((signer) => {
                      const domCoords = signer.position
                        ? pdfToDomCoords(
                            signer.position.x,
                            signer.position.y,
                            signer.position.width || DEFAULT_WIDTH,
                            signer.position.height || DEFAULT_HEIGHT
                          )
                        : null;

                      if (!domCoords) return null;

                      return (
                        <div
                          key={signer.id}
                          data-signature-box
                          className="absolute rounded cursor-move flex items-center justify-center"
                          style={{
                            left: `${domCoords.x}px`,
                            top: `${domCoords.y}px`,
                            width: `${DEFAULT_WIDTH}px`,
                            height: `${DEFAULT_HEIGHT}px`,
                            border: `2px solid ${signer.color}`,
                            backgroundColor: `${signer.color}20`,
                          }}
                          onMouseDown={(e) =>
                            handleSignatureBoxMouseDown(e, signer.id)
                          }
                        >
                          <div
                            className="text-xs font-medium text-center p-2"
                            style={{ color: signer.color }}
                          >
                            #{signer.order + 1} - {signer.name}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Document>
              </div>

              <Alert>
                <MapPin className="h-4 w-4" />
                <AlertDescription>
                  {instructions}
                </AlertDescription>
              </Alert>
            </div>
          </div>
        </div>

        <div className="p-6 pt-4 border-t">
          <DialogFooter>
            <div className="flex items-center gap-4 w-full">
              <div className="flex-1 text-sm text-muted-foreground">
                {allPositioned ? (
                  <span className="text-de-success font-medium">
                    {t("signing.sender.dialogs.position.allDone")}
                  </span>
                ) : (
                  <span>{t("signing.sender.dialogs.position.pending")}</span>
                )}
              </div>
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                {t("signing.sender.dialogs.cancel")}
              </Button>
              <Button onClick={handleConfirm} disabled={!allPositioned}>
                {t("signing.sender.dialogs.position.confirm")}
              </Button>
            </div>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
