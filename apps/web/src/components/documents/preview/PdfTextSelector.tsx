"use client";

import { useState, useEffect, useRef } from "react";
import { MessageSquarePlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { PdfAnnotation } from "@/types/comment";

interface PdfTextSelectorProps {
  pageNumber: number;
  pageWidth: number;
  pageHeight: number;
  onAnnotationCreate: (annotation: Omit<PdfAnnotation, "color">) => void;
}

interface Selection {
  text: string;
  rects: Array<{ x: number; y: number; width: number; height: number }>;
  position: { x: number; y: number };
}

export function PdfTextSelector({
  pageNumber,
  pageWidth,
  pageHeight,
  onAnnotationCreate,
}: PdfTextSelectorProps) {
  const t = useTranslations();
  const [selection, setSelection] = useState<Selection | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);

  useEffect(() => {
    const handleSelectionChange = () => {
      // Clear existing timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      // Debounce selection detection
      timeoutRef.current = setTimeout(() => {
        const windowSelection = window.getSelection();
        const selectedText = windowSelection?.toString().trim();

        if (!selectedText || selectedText.length === 0) {
          setSelection(null);
          return;
        }

        // Get selection range
        const range = windowSelection?.getRangeAt(0);
        if (!range) {
          setSelection(null);
          return;
        }

        // Find the PDF page container
        const pageElement = document.querySelector<HTMLElement>(
          `.react-pdf__Page[data-page-number="${pageNumber}"]`
        );

        if (!pageElement) {
          setSelection(null);
          return;
        }

        const pageRect = pageElement.getBoundingClientRect();

        // Get all rects for the selection (handles multi-line selections)
        const clientRects = range.getClientRects();
        const rects: Array<{
          x: number;
          y: number;
          width: number;
          height: number;
        }> = [];

        for (let i = 0; i < clientRects.length; i++) {
          const rect = clientRects[i];

          // Calculate position relative to page and normalize to 0-1 scale
          const x = (rect.left - pageRect.left) / pageWidth;
          const y = (rect.top - pageRect.top) / pageHeight;
          const width = rect.width / pageWidth;
          const height = rect.height / pageHeight;

          // Only include rects that are within the page bounds
          if (x >= 0 && y >= 0 && x + width <= 1 && y + height <= 1) {
            rects.push({ x, y, width, height });
          }
        }

        if (rects.length === 0) {
          setSelection(null);
          return;
        }

        // Calculate button position (use first rect)
        const firstRect = clientRects[0];
        const position = {
          x: firstRect.right - pageRect.left + 8,
          y: firstRect.top - pageRect.top,
        };

        setSelection({
          text: selectedText,
          rects,
          position,
        });
      }, 300);
    };

    document.addEventListener("selectionchange", handleSelectionChange);
    return () => {
      document.removeEventListener("selectionchange", handleSelectionChange);
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [pageNumber, pageWidth, pageHeight]);

  const handleAddComment = () => {
    if (!selection) return;

    onAnnotationCreate({
      page: pageNumber,
      rects: selection.rects,
      text: selection.text,
    });

    // Clear selection
    window.getSelection()?.removeAllRanges();
    setSelection(null);
  };

  if (!selection) {
    return null;
  }

  return (
    <div
      className="absolute z-10"
      style={{
        left: `${selection.position.x}px`,
        top: `${selection.position.y}px`,
      }}
    >
      <Button
        size="sm"
        onClick={handleAddComment}
        className="shadow-lg gap-1 h-8"
      >
        <MessageSquarePlus className="h-3 w-3" />
        {t("documents.preview.comment")}
      </Button>
    </div>
  );
}
