"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";

interface SimplePdfViewerProps {
  url: string;
}

// Dynamically import the client component with no SSR
const SimplePdfViewerClient = dynamic(
  () =>
    import("./SimplePdfViewerClient").then((mod) => mod.SimplePdfViewerClient),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    ),
  }
);

export function SimplePdfViewer({ url }: SimplePdfViewerProps) {
  return <SimplePdfViewerClient url={url} />;
}

