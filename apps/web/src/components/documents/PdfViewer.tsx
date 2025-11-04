"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";

interface PdfViewerProps {
  url: string;
  fileName: string;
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

export function PdfViewer({ url }: PdfViewerProps) {
  return <PdfViewerClient url={url} />;
}
