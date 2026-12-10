"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Download, FileText, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchDocumentFileUrl, usePortalDocuments } from "@/hooks/use-portal-documents";
import { usePortalMe } from "@/hooks/use-portal-me";
import { getErrorMessage } from "@/lib/api";
import { fileTypeLabel, formatFileSize } from "@/lib/format";

const LIMIT = 20;
const TH = "px-4 py-2.5 text-left text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase whitespace-nowrap";

export default function DocumentsPage() {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const { data, isLoading, isError } = usePortalDocuments({ page, limit: LIMIT, search });
  const { data: me } = usePortalMe();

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

  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));
  const firm = me?.organizationName ?? "o escritório";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <h1 className="m-0 font-de-display text-2xl leading-8 font-semibold tracking-[-0.005em]">Documentos</h1>
          <p className="m-0 text-sm text-de-ink-muted">Arquivos que {firm} compartilhou com você.</p>
        </div>
        <div className="relative w-full sm:w-80">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-de-ink-subtle"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Buscar pelo nome"
            aria-label="Buscar documentos"
            className="pl-9"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="overflow-hidden rounded-de-lg border border-de-border bg-de-surface">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 border-b border-de-border px-4 py-3 last:border-0">
              <Skeleton className="size-8 rounded-de-sm" />
              <Skeleton className="h-4 w-64" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <p className="m-0 rounded-de-md bg-de-danger-soft px-4 py-3 text-sm text-de-ink">
          Não foi possível carregar os documentos. Recarregue a página para tentar de novo.
        </p>
      ) : data && data.items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-de-lg border border-de-border bg-de-surface px-6 py-12 text-center">
          <span aria-hidden="true" className="grid size-12 place-items-center rounded-de-lg bg-de-brand-soft text-de-brand-ink">
            <FileText className="size-5" />
          </span>
          <h2 className="m-0 font-de-display text-[15px] leading-[22px] font-semibold">
            {search ? "Nenhum documento encontrado" : "Nenhum documento ainda"}
          </h2>
          <p className="m-0 max-w-[38ch] text-sm text-de-ink-muted">
            {search
              ? `Nada com “${search}” no nome. Confira a grafia ou busque por outra palavra.`
              : `Quando ${firm} compartilhar um arquivo com você, ele aparece aqui.`}
          </p>
        </div>
      ) : (
        <div className="min-w-0 overflow-x-auto rounded-de-lg border border-de-border bg-de-surface">
          <table className="w-full table-fixed border-collapse text-sm text-de-ink">
            <thead className="border-b border-de-border bg-de-surface-sunken">
              <tr>
                <th scope="col" className={TH}>Documento</th>
                <th scope="col" className={`${TH} hidden w-44 sm:table-cell`}>Compartilhado em</th>
                <th scope="col" className={`${TH} hidden w-28 text-right sm:table-cell`}>Tamanho</th>
                <th scope="col" className={`${TH} w-14 sm:w-16`}>
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data?.items.map((doc) => {
                const sharedAt = format(new Date(doc.sharedAt), "dd/MM/yyyy");
                return (
                  <tr key={doc.id} className="border-b border-de-border last:border-0 hover:bg-de-surface-hover">
                    <td className="h-14 px-4 py-2 sm:h-12">
                      <Link
                        href={`/documentos/${doc.id}`}
                        className="flex min-w-0 items-center gap-3 rounded-de-sm text-de-ink"
                      >
                        <span
                          aria-hidden="true"
                          className="grid size-8 shrink-0 place-items-center rounded-de-sm bg-de-surface-sunken text-de-ink-muted"
                        >
                          <FileText className="size-4" />
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate font-medium">{doc.name}</span>
                          <span className="text-xs text-de-ink-subtle">
                            {fileTypeLabel(doc.mimeType)}
                            <span className="sm:hidden"> · {sharedAt}</span>
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className="hidden px-4 whitespace-nowrap text-de-ink-muted sm:table-cell">{sharedAt}</td>
                    <td className="hidden px-4 text-right font-de-mono text-[13px] whitespace-nowrap text-de-ink-muted tabular-nums sm:table-cell">
                      {formatFileSize(doc.size)}
                    </td>
                    <td className="px-2 sm:px-4">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => download(doc.id)}
                        aria-label={`Baixar ${doc.name}`}
                        className="size-11 sm:size-8"
                      >
                        <Download />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {data && data.items.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-de-ink-subtle">
          <span>
            {total} {total === 1 ? "documento" : "documentos"}. Se faltar algum, peça ao escritório para compartilhá-lo no portal.
          </span>
          {total > LIMIT && (
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Anterior
              </Button>
              <span className="font-de-mono text-de-ink-muted">
                {page} de {totalPages}
              </span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Próxima
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
