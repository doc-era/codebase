"use client";

import { Fragment, use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Download, FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchDocumentFileUrl, usePortalDocument } from "@/hooks/use-portal-documents";
import { usePortalMe } from "@/hooks/use-portal-me";
import { getErrorMessage, isNotFound } from "@/lib/api";
import { useFileTypeLabel, usePortalFormat } from "@/i18n/use-portal-format";

// pdfjs touches browser APIs on import: load it only on the client.
const PdfViewer = dynamic(() => import("@/components/pdf-viewer").then((m) => m.PdfViewer), {
  ssr: false,
  loading: () => <Skeleton className="mx-auto h-[70vh] w-full max-w-[900px] rounded-[2px]" />,
});

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase">{label}</dt>
      <dd className="m-0 text-sm text-de-ink">{children}</dd>
    </div>
  );
}

export default function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: doc, error: docError } = usePortalDocument(id);
  const { data: me } = usePortalMe();
  const t = useTranslations();
  const { formatInstantDay, formatFileSize, formatNumber } = usePortalFormat();
  const fileTypeLabel = useFileTypeLabel();
  const isPdf = doc?.mimeType === "application/pdf";

  const [viewUrl, setViewUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [missing, setMissing] = useState(false);
  const [pageCount, setPageCount] = useState<number | null>(null);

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
  const onPdfLoaded = useCallback((n: number) => setPageCount(n), []);

  async function download() {
    try {
      window.location.assign(await fetchDocumentFileUrl(id, "attachment"));
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  const notFound = missing || isNotFound(docError);
  const folders = doc?.breadcrumb ?? [];
  const sharedAt = doc ? formatInstantDay(doc.sharedAt) : null;

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label={t("portal.common.breadcrumb")}>
        <ol className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0 text-[13px] leading-[18px] text-de-ink-muted">
          <li className={folders.length > 0 ? "hidden sm:block" : undefined}>
            <Link
              href="/documentos"
              className="inline-flex items-center gap-1 rounded-de-xs text-de-ink-muted hover:text-de-brand-ink hover:underline"
            >
              <ChevronLeft className="size-3.5 sm:hidden" aria-hidden="true" />
              {t("portal.documents.title")}
            </Link>
          </li>
          <li aria-hidden="true" className="hidden sm:block">
            <ChevronRight className="size-3.5 text-de-ink-subtle" />
          </li>
          {folders.map((folder, i) => (
            <Fragment key={folder.id}>
              <li className={i === folders.length - 1 ? undefined : "hidden sm:block"}>
                <Link
                  href={`/documentos?pasta=${folder.id}`}
                  className="inline-flex max-w-[30ch] items-center gap-1 truncate rounded-de-xs text-de-ink-muted hover:text-de-brand-ink hover:underline"
                >
                  {i === folders.length - 1 && <ChevronLeft className="size-3.5 shrink-0 sm:hidden" aria-hidden="true" />}
                  <span className="truncate">{folder.name}</span>
                </Link>
              </li>
              <li aria-hidden="true" className="hidden sm:block">
                <ChevronRight className="size-3.5 text-de-ink-subtle" />
              </li>
            </Fragment>
          ))}
          <li aria-current="page" className="hidden max-w-[60ch] truncate sm:block font-medium text-de-ink">
            {doc?.name ?? (notFound ? t("portal.document.notFoundCrumb") : "…")}
          </li>
        </ol>
      </nav>

      {notFound ? (
        <div className="flex flex-col items-center gap-3 rounded-de-lg border border-de-border bg-de-surface px-6 py-12 text-center">
          <span aria-hidden="true" className="grid size-12 place-items-center rounded-de-lg bg-de-brand-soft text-de-brand-ink">
            <FileText className="size-5" />
          </span>
          <h1 className="m-0 font-de-display text-[15px] leading-[22px] font-semibold">{t("portal.document.notFoundTitle")}</h1>
          <p className="m-0 max-w-[40ch] text-sm text-de-ink-muted">
            {t("portal.document.notFoundBody")}
          </p>
          <Button asChild variant="outline" size="sm">
            <Link href="/documentos">{t("portal.documents.seeAll")}</Link>
          </Button>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-col gap-1">
              {doc ? (
                <h1 className="m-0 font-de-display text-xl leading-7 font-semibold tracking-[-0.005em] break-words sm:text-2xl sm:leading-8">
                  {doc.name}
                  {doc.signed && (
                    <span className="ml-2 inline-block rounded-de-sm bg-de-success-soft px-2 py-0.5 align-middle font-de-sans text-xs leading-4 font-medium tracking-normal text-de-success">
                      {t("portal.documents.signed")}
                    </span>
                  )}
                </h1>
              ) : (
                <Skeleton className="h-8 w-72" />
              )}
              {doc && me && (
                <span className="text-[13px] text-de-ink-muted">
                  {t("portal.document.sharedBy", { firm: me.organizationName, date: sharedAt ?? "" })}
                </span>
              )}
            </div>
            <Button onClick={download} disabled={!doc} className="w-full sm:w-auto">
              <Download />
              {isPdf ? t("portal.document.downloadPdf") : t("portal.document.download")}
            </Button>
          </div>

          <div className="flex flex-wrap items-start gap-6">
            <section
              aria-label={t("portal.document.previewLabel")}
              className="min-w-0 flex-[999_1_560px] overflow-hidden rounded-de-lg border border-de-border bg-de-surface"
            >
              {doc && !isPdf ? (
                <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
                  <span aria-hidden="true" className="grid size-12 place-items-center rounded-de-lg bg-de-brand-soft text-de-brand-ink">
                    <FileText className="size-5" />
                  </span>
                  <h2 className="m-0 font-de-display text-[15px] leading-[22px] font-semibold">
                    {t("portal.document.noPreviewTitle")}
                  </h2>
                  <p className="m-0 max-w-[40ch] text-sm text-de-ink-muted">
                    {t("portal.document.noPreviewBody")}
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-3 border-b border-de-border px-4 py-2.5">
                    <span className="font-de-mono text-[13px] text-de-ink-muted">
                      {pageCount ? t("portal.document.pages", { count: pageCount }) : t("portal.document.loading")}
                    </span>
                  </div>
                  <div className="bg-de-surface-sunken p-3 sm:p-8">
                    {failed ? (
                      <p className="m-0 py-12 text-center text-sm text-de-ink-muted">
                        {t("portal.document.viewFailed")}
                      </p>
                    ) : viewUrl ? (
                      <PdfViewer url={viewUrl} onError={onPdfError} onLoaded={onPdfLoaded} />
                    ) : (
                      <Skeleton className="mx-auto h-[70vh] w-full max-w-[900px] rounded-[2px]" />
                    )}
                  </div>
                </>
              )}
            </section>

            <aside className="min-w-0 flex-[1_1_300px] rounded-de-lg border border-de-border bg-de-surface">
              <div className="border-b border-de-border px-6 py-4">
                <h2 className="m-0 font-de-display text-lg leading-[26px] font-semibold">{t("portal.document.details")}</h2>
              </div>
              {doc ? (
                <dl className="m-0 grid grid-cols-2 gap-4 px-6 py-4">
                  <Detail label={t("portal.document.format")}>{fileTypeLabel(doc.mimeType)}</Detail>
                  <Detail label={t("portal.document.size")}>
                    <span className="font-de-mono text-[13px]">{formatFileSize(doc.size)}</span>
                  </Detail>
                  <Detail label={t("portal.document.shared")}>{sharedAt}</Detail>
                  {pageCount && (
                    <Detail label={t("portal.document.pagesLabel")}>
                      <span className="font-de-mono text-[13px]">{formatNumber(pageCount)}</span>
                    </Detail>
                  )}
                </dl>
              ) : (
                <div className="space-y-3 px-6 py-4">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-4 w-24" />
                </div>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
