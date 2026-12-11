"use client";

import type { ReactNode } from "react";
import { format, formatDistanceToNow } from "date-fns";
import { useLocale, useTranslations } from "next-intl";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { Download, Eye, Loader2, MessageSquare, ShieldCheck, Trash2 } from "lucide-react";
import { Badge } from "@/components/de";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { ApprovalStatusBadge } from "@/components/workflows/approvals/ApprovalStatusBadge";
import { ApprovalWorkflow } from "@/types/approval-workflows";
import { DocumentVersion } from "@/types/document";
import { formatBytes } from "@/lib/baseUtils";
import { cn } from "@/lib/utils";
import { iconButtonClass } from "../ui";
import { contentCreatorName } from "@/lib/content-creator";

/** One row of the version history: number, badges, file info and row actions. */
export function VersionItem({
  version,
  isCurrent,
  workflow,
  canDelete,
  isDownloading,
  isDeleting,
  onPreview,
  onDownload,
  onDelete,
  onViewSignatures,
  onViewApproval,
  children,
}: {
  version: DocumentVersion;
  isCurrent: boolean;
  /** The version's approval workflow, when there is one to show. */
  workflow?: ApprovalWorkflow;
  canDelete: boolean;
  isDownloading: boolean;
  isDeleting: boolean;
  onPreview: () => void;
  onDownload: () => void;
  onDelete: () => void;
  onViewSignatures: () => void;
  onViewApproval: () => void;
  /** Extra content under the row (the approvals block). */
  children?: ReactNode;
}) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const locale = useLocale();
  const createdAt = new Date(version.createdAt);
  const versionLabel = t("documents.versions.number", { version: version.versionNumber });
  const createdAtLabel = format(createdAt, "P pp", { locale: dateLocale });

  return (
    <li className="border-t border-de-border px-5 py-4 first:border-t-0">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-h-8 flex-wrap items-center gap-2">
          <span className="font-de-mono text-[13px] font-semibold text-de-ink">{versionLabel}</span>
          {isCurrent && <Badge tone="info">{t("documents.versions.current")}</Badge>}
          {workflow && (
            <button
              type="button"
              aria-label={t("documents.versions.viewApproval")}
              onClick={onViewApproval}
              className="rounded-de-sm transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring"
            >
              <ApprovalStatusBadge status={workflow.status} size="sm" />
            </button>
          )}
        </div>

        <div className="flex shrink-0 gap-0.5">
          {version.signaturesCount > 0 && (
            <button
              type="button"
              aria-label={t("documents.versions.signaturesLabel", { count: version.signaturesCount })}
              title={t("documents.versions.signaturesTitle")}
              onClick={onViewSignatures}
              className={cn(iconButtonClass, version.signaturesCount > 1 && "w-auto gap-1 px-2")}
            >
              <ShieldCheck strokeWidth={1.75} aria-hidden="true" />
              {version.signaturesCount > 1 && (
                <span className="font-de-mono text-xs tabular-nums">{version.signaturesCount}</span>
              )}
            </button>
          )}

          <OrganizationPermissionGuard permission="comments.view">
            <button
              type="button"
              aria-label={t("documents.versions.viewWithComments")}
              title={t("documents.versions.viewWithComments")}
              onClick={onPreview}
              className={iconButtonClass}
            >
              <MessageSquare strokeWidth={1.75} aria-hidden="true" />
            </button>
          </OrganizationPermissionGuard>

          <button type="button" aria-label={t("documents.versions.view")} title={t("documents.versions.view")} onClick={onPreview} className={iconButtonClass}>
            <Eye strokeWidth={1.75} aria-hidden="true" />
          </button>

          <OrganizationPermissionGuard permission="documents.download">
            <button
              type="button"
              aria-label={t("documents.versions.download")}
              title={t("documents.versions.download")}
              onClick={onDownload}
              disabled={isDownloading}
              className={iconButtonClass}
            >
              {isDownloading ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Download strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          </OrganizationPermissionGuard>

          <OrganizationPermissionGuard permission="documents.delete">
            {/* Only the author can delete a version. */}
            {canDelete && (
              <button
                type="button"
                aria-label={t("documents.versions.deleteLabel", { version: version.versionNumber })}
                title={t("documents.versions.delete")}
                onClick={onDelete}
                disabled={isDeleting}
                className={cn(iconButtonClass, "hover:bg-de-danger-soft hover:text-de-danger")}
              >
                {isDeleting ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Trash2 strokeWidth={1.75} aria-hidden="true" />}
              </button>
            )}
          </OrganizationPermissionGuard>
        </div>
      </div>

      <div className="mt-1.5 flex flex-col gap-0.5">
        <p className="m-0 truncate text-[13px] font-medium text-de-ink" title={version.storageFile.originalName}>
          {version.storageFile.originalName}
        </p>
        <p className="m-0 truncate font-de-mono text-xs leading-4 text-de-ink-subtle">
          {version.storageFile.mimeType} · {formatBytes(version.storageFile.size, locale)}
        </p>
        <p className="m-0 text-xs leading-4 text-de-ink-muted">
          {t("documents.versions.uploadedBy", {
            name: contentCreatorName(version.uploadedBy),
            when: formatDistanceToNow(createdAt, { addSuffix: true, locale: dateLocale }),
          })}{" "}
          <span className="tabular-nums text-de-ink-subtle">({createdAtLabel})</span>
        </p>
      </div>

      {version.uploadNotes && (
        <p className="m-0 mt-2.5 border-l-2 border-de-border-strong pl-3 text-[13px] leading-[18px] break-words text-de-ink-muted">
          {version.uploadNotes}
        </p>
      )}

      {children}
    </li>
  );
}
