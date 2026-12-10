"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Download, Eye, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchDocumentFileUrl, usePortalDocuments } from "@/hooks/use-portal-documents";
import { getErrorMessage } from "@/lib/api";

const LIMIT = 20;

export default function DocumentsPage() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const { data, isLoading, isError } = usePortalDocuments({ page, limit: LIMIT, search });

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  async function download(id: string) {
    try {
      window.location.assign(await fetchDocumentFileUrl(id, "attachment"));
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / LIMIT));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold text-de-ink">Documentos</h1>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-de-ink-muted" />
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Buscar documento"
            aria-label="Buscar documento"
            className="pl-9"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : isError ? (
        <p className="text-sm text-de-ink-muted">Não foi possível carregar os documentos.</p>
      ) : data && data.items.length === 0 ? (
        <p className="rounded-xl border border-de-border bg-de-surface p-8 text-center text-sm text-de-ink-muted">
          {search ? "Nenhum documento encontrado." : "Nenhum documento compartilhado com você ainda."}
        </p>
      ) : (
        <ul className="divide-y divide-de-border rounded-xl border border-de-border bg-de-surface">
          {data?.items.map((doc) => (
            <li key={doc.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate font-medium text-de-ink">{doc.name}</p>
                <p className="text-sm text-de-ink-muted">
                  Compartilhado em {format(new Date(doc.sharedAt), "dd/MM/yyyy")}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href={`/documentos/${doc.id}`}>
                    <Eye />
                    Visualizar
                  </Link>
                </Button>
                <Button variant="outline" size="sm" onClick={() => download(doc.id)}>
                  <Download />
                  Baixar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {data && data.total > LIMIT && (
        <div className="flex items-center justify-between text-sm text-de-ink-muted">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Anterior
          </Button>
          <span>
            Página {page} de {totalPages}
          </span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            Próxima
          </Button>
        </div>
      )}
    </div>
  );
}
