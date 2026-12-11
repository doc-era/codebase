"use client";

import { ChevronLeft, ChevronRight, FileText, FolderOpen, Sparkles } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useTranslations } from "next-intl";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { Badge, Button, PanelEmpty, PanelError, SkeletonLine } from "@/components/de";
import { SearchDocumentResult, SearchDocumentsResponse } from "@/types/document";
import { renderHighlightedSnippet } from "@/lib/safe-text";

interface DocumentSearchResultsProps {
  data?: SearchDocumentsResponse;
  isLoading?: boolean;
  error?: Error | null;
  onRetry?: () => void;
  retrying?: boolean;
  onDocumentClick?: (documentId: string) => void;
  onPageChange?: (page: number) => void;
  currentPage?: number;
}

export function DocumentSearchResults({
  data,
  isLoading = false,
  error,
  onRetry,
  retrying,
  onDocumentClick,
  onPageChange,
  currentPage = 1,
}: DocumentSearchResultsProps) {
  const t = useTranslations();
  if (isLoading) {
    return (
      <div className="flex flex-col gap-2" aria-busy="true" aria-label={t("documents.search.results.loading")}>
        {[1, 2, 3].map((i) => (
          <SkeletonLine key={i} className="h-[84px] w-full rounded-de-md" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <PanelError title={t("documents.search.results.errorTitle")} onRetry={onRetry} retrying={retrying}>
        {t("documents.search.results.errorBody")}
      </PanelError>
    );
  }

  if (!data || data.documents.length === 0) {
    return (
      <PanelEmpty icon={<FolderOpen strokeWidth={1.75} />} title={t("documents.search.results.noneTitle")}>
        {t("documents.search.results.noneHint")}
      </PanelEmpty>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {data.searchedContent && (
        <Badge tone="info" dot={false} className="self-start">
          <Sparkles className="size-3" aria-hidden="true" />
          {t("documents.search.results.smartBadge")}
        </Badge>
      )}

      <ul className="m-0 list-none overflow-hidden rounded-de-lg border border-de-border p-0">
        {data.documents.map((document) => (
          <DocumentResultRow
            key={document.id}
            document={document}
            onClick={() => onDocumentClick?.(document.id)}
            searchedContent={data.searchedContent}
          />
        ))}
      </ul>

      {data.pagination.totalPages > 1 && (
        <div className="flex items-center justify-between gap-2">
          <span className="font-de-mono text-xs text-de-ink-muted tabular-nums">
            {t("documents.search.results.pageOf", { page: data.pagination.page, total: data.pagination.totalPages })}
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              className="w-8 px-0"
              aria-label={t("documents.search.results.previousPage")}
              onClick={() => onPageChange?.(currentPage - 1)}
              disabled={currentPage === 1}
            >
              <ChevronLeft strokeWidth={1.75} aria-hidden="true" />
            </Button>
            <Button
              size="sm"
              className="w-8 px-0"
              aria-label={t("documents.search.results.nextPage")}
              onClick={() => onPageChange?.(currentPage + 1)}
              disabled={!data.pagination.hasMore}
            >
              <ChevronRight strokeWidth={1.75} aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function DocumentResultRow({
  document,
  onClick,
  searchedContent,
}: {
  document: SearchDocumentResult;
  onClick: () => void;
  searchedContent: boolean;
}) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const ocrStatus = document.latestVersion?.ocrStatus;

  return (
    <li className="border-t border-de-border first:border-t-0">
      <button
        type="button"
        onClick={onClick}
        className="group flex w-full flex-col items-stretch gap-2.5 px-4 py-3 text-left transition-colors hover:bg-de-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-de-focus-ring"
      >
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="grid size-8 shrink-0 place-items-center rounded-de-sm bg-de-brand-soft text-de-brand-ink"
          >
            <FileText className="size-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0 flex-1">
            <span className="block font-medium break-words text-de-ink group-hover:text-de-brand-ink">
              {document.name}
            </span>
            {document.description && (
              <span className="line-clamp-1 text-[13px] leading-[18px] text-de-ink-muted">{document.description}</span>
            )}
          </div>
          <span className="shrink-0 text-xs leading-4 whitespace-nowrap text-de-ink-subtle">
            {formatDistanceToNow(new Date(document.updatedAt), { addSuffix: true, locale: dateLocale })}
          </span>
        </div>

        {document.snippet && (
          <span className="block rounded-de-md bg-de-surface-sunken px-3 py-2 text-[13px] leading-[18px] text-de-ink [&_mark]:rounded-de-xs [&_mark]:bg-de-warning-soft [&_mark]:px-0.5 [&_mark]:font-semibold [&_mark]:text-de-ink">
            {renderHighlightedSnippet(document.snippet)}
          </span>
        )}

        <span className="flex flex-wrap items-center gap-1.5">
          {document.folder && (
            <Badge dot={false}>
              <FolderOpen className="size-3" aria-hidden="true" />
              {document.folder.name}
            </Badge>
          )}

          {document.departments.length > 0 ? (
            document.departments.map((dept) => (
              <Badge key={dept.id} dot={false}>
                {dept.name}
              </Badge>
            ))
          ) : (
            <Badge dot={false}>{t("documents.search.results.allDepartments")}</Badge>
          )}

          {searchedContent && ocrStatus && (
            <Badge tone={ocrStatus === "completed" ? "success" : "neutral"}>
              {ocrStatus === "completed" ? t("documents.search.results.ocrProcessed") : t("documents.search.results.ocrPending")}
              {document.latestVersion?.ocrConfidence &&
                ` (${Math.round(document.latestVersion.ocrConfidence)}%)`}
            </Badge>
          )}

          {document.latestVersion && (
            <span className="min-w-0 truncate font-de-mono text-xs text-de-ink-subtle">
              {t("documents.search.results.versionFile", {
                version: document.latestVersion.versionNumber,
                file: document.latestVersion.originalFilename,
              })}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}
