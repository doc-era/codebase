"use client";

import { Fragment, Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ChevronRight, Download, FileText, Folder, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchDocumentFileUrl, usePortalDocuments } from "@/hooks/use-portal-documents";
import { getErrorMessage, isNotFound } from "@/lib/api";
import { useFileTypeLabel, usePortalFirm, usePortalFormat } from "@/i18n/use-portal-format";

const LIMIT = 20;
const TH = "px-4 py-2.5 text-left text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase whitespace-nowrap";

export default function DocumentsPage() {
  return (
    <Suspense fallback={null}>
      <FolderAwareDocuments />
    </Suspense>
  );
}

// Keyed by folder so changing folder resets page and search.
function FolderAwareDocuments() {
  const folderId = useSearchParams().get("pasta") || undefined;
  return <Documents key={folderId ?? "root"} folderId={folderId} />;
}

function Documents({ folderId }: { folderId?: string }) {
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const { data, isLoading, isError, error } = usePortalDocuments({ page, limit: LIMIT, search, folderId });
  const t = useTranslations();
  const { formatInstantDay, formatFileSize } = usePortalFormat();
  const firmArgs = usePortalFirm();
  const fileTypeLabel = useFileTypeLabel();

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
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
  const searching = search !== "";
  const folders = !searching && page === 1 ? (data?.folders ?? []) : [];
  const trail = !searching ? (data?.breadcrumb ?? []) : [];
  const currentFolder = trail[trail.length - 1];
  const folderMissing = !!folderId && isError && isNotFound(error);
  const hasRows = (data?.items.length ?? 0) > 0 || folders.length > 0;

  return (
    <div className="flex flex-col gap-6">
      {trail.length > 0 && (
        <nav aria-label={t("portal.common.breadcrumb")}>
          <ol className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0 text-[13px] leading-[18px] text-de-ink-muted">
            <li>
              <Link href="/documentos" className="rounded-de-xs text-de-ink-muted hover:text-de-brand-ink hover:underline">
                {t("portal.documents.title")}
              </Link>
            </li>
            {trail.map((folder, i) => (
              <Fragment key={folder.id}>
                <li aria-hidden="true">
                  <ChevronRight className="size-3.5 text-de-ink-subtle" />
                </li>
                {i === trail.length - 1 ? (
                  <li aria-current="page" className="max-w-[30ch] truncate font-medium text-de-ink">
                    {folder.name}
                  </li>
                ) : (
                  <li className="max-w-[30ch] truncate">
                    <Link
                      href={`/documentos?pasta=${folder.id}`}
                      className="rounded-de-xs text-de-ink-muted hover:text-de-brand-ink hover:underline"
                    >
                      {folder.name}
                    </Link>
                  </li>
                )}
              </Fragment>
            ))}
          </ol>
        </nav>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          {folderId && !data && isLoading ? (
            <Skeleton className="h-8 w-48" />
          ) : (
            <h1 className="m-0 font-de-display text-2xl leading-8 font-semibold tracking-[-0.005em] break-words">
              {folderMissing ? t("portal.documents.title") : (currentFolder?.name ?? t("portal.documents.title"))}
            </h1>
          )}
          <p className="m-0 text-sm text-de-ink-muted">{t("portal.documents.subtitle", firmArgs)}</p>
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
            placeholder={t("portal.documents.searchPlaceholder")}
            aria-label={t("portal.documents.searchLabel")}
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
      ) : folderMissing ? (
        <div className="flex flex-col items-center gap-3 rounded-de-lg border border-de-border bg-de-surface px-6 py-12 text-center">
          <span aria-hidden="true" className="grid size-12 place-items-center rounded-de-lg bg-de-brand-soft text-de-brand-ink">
            <Folder className="size-5" />
          </span>
          <h2 className="m-0 font-de-display text-[15px] leading-[22px] font-semibold">{t("portal.documents.folderNotFoundTitle")}</h2>
          <p className="m-0 max-w-[40ch] text-sm text-de-ink-muted">
            {t("portal.documents.folderNotFoundBody")}
          </p>
          <Button asChild variant="outline" size="sm">
            <Link href="/documentos">{t("portal.documents.seeAll")}</Link>
          </Button>
        </div>
      ) : isError ? (
        <p className="m-0 rounded-de-md bg-de-danger-soft px-4 py-3 text-sm text-de-ink">
          {t("portal.documents.loadError")}
        </p>
      ) : data && !hasRows ? (
        <div className="flex flex-col items-center gap-3 rounded-de-lg border border-de-border bg-de-surface px-6 py-12 text-center">
          <span aria-hidden="true" className="grid size-12 place-items-center rounded-de-lg bg-de-brand-soft text-de-brand-ink">
            <FileText className="size-5" />
          </span>
          <h2 className="m-0 font-de-display text-[15px] leading-[22px] font-semibold">
            {search
              ? t("portal.documents.emptySearchTitle")
              : folderId
                ? t("portal.documents.emptyFolderTitle")
                : t("portal.documents.emptyTitle")}
          </h2>
          <p className="m-0 max-w-[38ch] text-sm text-de-ink-muted">
            {search
              ? t("portal.documents.emptySearchBody", { search })
              : folderId
                ? t("portal.documents.emptyFolderBody", firmArgs)
                : t("portal.documents.emptyBody", firmArgs)}
          </p>
        </div>
      ) : (
        <div className="min-w-0 overflow-x-auto rounded-de-lg border border-de-border bg-de-surface">
          <table className="w-full table-fixed border-collapse text-sm text-de-ink">
            <thead className="border-b border-de-border bg-de-surface-sunken">
              <tr>
                <th scope="col" className={TH}>{t("portal.documents.colDocument")}</th>
                <th scope="col" className={`${TH} hidden w-44 sm:table-cell`}>{t("portal.documents.colSharedAt")}</th>
                <th scope="col" className={`${TH} hidden w-28 text-right sm:table-cell`}>{t("portal.documents.colSize")}</th>
                <th scope="col" className={`${TH} w-14 sm:w-16`}>
                  <span className="sr-only">{t("portal.documents.colActions")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {folders.map((folder) => (
                <tr key={folder.id} className="border-b border-de-border hover:bg-de-surface-hover">
                  <td className="h-14 px-4 py-2 sm:h-12">
                    <Link
                      href={`/documentos?pasta=${folder.id}`}
                      className="flex min-w-0 items-center gap-3 rounded-de-sm text-de-ink"
                    >
                      <span
                        aria-hidden="true"
                        className="grid size-8 shrink-0 place-items-center rounded-de-sm bg-de-surface-sunken text-de-ink-muted"
                      >
                        <Folder className="size-4" />
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate font-medium">{folder.name}</span>
                        <span className="text-xs text-de-ink-subtle">
                          {t("portal.documents.count", { count: folder.documentCount })}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td className="hidden px-4 sm:table-cell" />
                  <td className="hidden px-4 sm:table-cell" />
                  <td className="px-2 sm:px-4" />
                </tr>
              ))}
              {data?.items.map((doc) => {
                const sharedAt = formatInstantDay(doc.sharedAt);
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
                            {doc.signed && (
                              <span className="mr-1.5 rounded-de-sm bg-de-success-soft px-1.5 py-0.5 font-medium text-de-success">
                                {t("portal.documents.signed")}
                              </span>
                            )}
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
                        aria-label={t("portal.documents.download", { name: doc.name })}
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
            {t("portal.documents.footer", { count: total })}
          </span>
          {total > LIMIT && (
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                {t("portal.documents.previous")}
              </Button>
              <span className="font-de-mono text-de-ink-muted">
                {t("portal.documents.pageOf", { page, total: totalPages })}
              </span>
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                {t("portal.documents.next")}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
