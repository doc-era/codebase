"use client";

import { useEffect, useRef, useState } from "react";
import * as pdfjs from "pdfjs-dist";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Skeleton } from "@/components/ui/skeleton";

// Same setup as apps/web/src/lib/pdf-worker.ts: the worker is bundled by Next
// and served from our own origin, never a CDN.
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url,
).toString();

function PdfPage({ pdf, pageNumber, width }: { pdf: PDFDocumentProxy; pageNumber: number; width: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<unknown> } | null = null;
    (async () => {
      const page = await pdf.getPage(pageNumber);
      if (cancelled || !canvasRef.current) return;
      const base = page.getViewport({ scale: 1 });
      const dpr = window.devicePixelRatio || 1;
      const scale = width / base.width;
      const viewport = page.getViewport({ scale: scale * dpr });
      const canvas = canvasRef.current;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${base.height * scale}px`;
      task = page.render({ canvasContext: canvas.getContext("2d")!, viewport });
      await task.promise;
    })().catch(() => undefined);
    return () => {
      cancelled = true;
      task?.cancel();
    };
  }, [pdf, pageNumber, width]);

  return <canvas ref={canvasRef} className="mx-auto rounded-[2px] bg-white shadow-de-md" />;
}

export function PdfViewer({
  url,
  onError,
  onLoaded,
}: {
  url: string;
  onError: () => void;
  onLoaded?: (pageCount: number) => void;
}) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [width, setWidth] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const loading = pdfjs.getDocument({ url });
    let doc: PDFDocumentProxy | null = null;
    // Cleanup destroys the load, which rejects it ("Worker was destroyed"). That is
    // not a failure: under StrictMode it would flag the remounted viewer as failed,
    // unmount it and cancel the real download.
    let active = true;
    loading.promise
      .then((d) => {
        doc = d;
        if (active) {
          setPdf(d);
          onLoaded?.(d.numPages);
        }
      })
      .catch(() => {
        if (active) onError();
      });
    return () => {
      active = false;
      loading.destroy();
      doc?.destroy();
    };
  }, [url, onError, onLoaded]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setWidth(Math.min(el.clientWidth, 900));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={containerRef} className="space-y-4">
      {!pdf && <Skeleton className="mx-auto h-[70vh] w-full max-w-[900px] rounded-[2px]" />}
      {pdf &&
        width > 0 &&
        Array.from({ length: pdf.numPages }, (_, i) => (
          <PdfPage key={i + 1} pdf={pdf} pageNumber={i + 1} width={width} />
        ))}
    </div>
  );
}
