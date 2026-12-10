"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowLeft, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchDocumentFileUrl, usePortalDocuments } from "@/hooks/use-portal-documents";
import { getErrorMessage, isNotFound } from "@/lib/api";

// pdfjs touches browser APIs on import: load it only on the client.
const PdfViewer = dynamic(() => import("@/components/pdf-viewer").then((m) => m.PdfViewer), {
  ssr: false,
  loading: () => <Skeleton className="h-[70vh] w-full" />,
});

export default function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  // The list is small and cached; it gives the name and type without a new endpoint.
  const { data, isLoading } = usePortalDocuments({ page: 1, limit: 100, search: "" });
  const doc = data?.items.find((d) => d.id === id);
  const isPdf = doc?.mimeType === "application/pdf";

  const [viewUrl, setViewUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    if (!isPdf) return;
    let active = true;
    fetchDocumentFileUrl(id, "inline")
      .then((url) => active && setViewUrl(url))
      .catch((error) => {
        if (!active) return;
        if (isNotFound(error)) setMissing(true);
        else setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [id, isPdf]);

  const onPdfError = useCallback(() => setFailed(true), []);

  async function download() {
    try {
      window.location.assign(await fetchDocumentFileUrl(id, "attachment"));
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  const notFound = missing || (!isLoading && data && !doc);

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm">
        <Link href="/documentos">
          <ArrowLeft />
          Voltar
        </Link>
      </Button>

      {notFound ? (
        <p className="rounded-xl border border-de-border bg-de-surface p-8 text-center text-sm text-de-ink-muted">
          Documento não encontrado.
        </p>
      ) : (
        <>
          <div className="flex items-center justify-between gap-4">
            {doc ? (
              <h1 className="truncate text-xl font-semibold text-de-ink">{doc.name}</h1>
            ) : (
              <Skeleton className="h-7 w-64" />
            )}
            <Button variant="outline" size="sm" onClick={download} disabled={!doc}>
              <Download />
              Baixar
            </Button>
          </div>

          {doc && !isPdf ? (
            <p className="rounded-xl border border-de-border bg-de-surface p-8 text-center text-sm text-de-ink-muted">
              Este tipo de arquivo não pode ser visualizado aqui. Use o botão Baixar.
            </p>
          ) : failed ? (
            <p className="text-sm text-de-ink-muted">
              Não foi possível exibir o documento. Tente baixá-lo.
            </p>
          ) : viewUrl ? (
            <PdfViewer url={viewUrl} onError={onPdfError} />
          ) : (
            <Skeleton className="h-[70vh] w-full" />
          )}
        </>
      )}
    </div>
  );
}
