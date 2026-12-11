"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, FileText, Folder, HardDrive } from "lucide-react";
import { cn } from "@/lib/utils";
import { SkeletonLine } from "@/components/de";
import type { DashboardStats, ImportantDate } from "@/types/dashboard";
import { formatCount, formatStorage } from "./format";

function Cell({
  icon,
  label,
  value,
  meta,
  loading,
  alert,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  meta?: ReactNode;
  loading?: boolean;
  alert?: boolean;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5 bg-de-surface px-6 py-5", alert && "bg-de-danger-soft")}>
      <div
        className={cn(
          "flex items-center gap-2 text-[13px] leading-[18px] font-medium text-de-ink-muted [&_svg]:size-4",
          alert && "text-de-danger"
        )}
      >
        {icon}
        {label}
      </div>
      {loading ? (
        <SkeletonLine className="my-1 h-7 w-24" />
      ) : (
        <div
          className={cn(
            "font-de-display text-[28px] leading-9 font-semibold tracking-[-0.01em] text-de-ink tabular-nums",
            alert && "text-de-danger"
          )}
        >
          {value}
        </div>
      )}
      {meta && <div className="text-xs leading-4 text-de-ink-muted">{meta}</div>}
    </div>
  );
}

export function SummaryStrip({
  stats,
  overdue,
  loading,
  showOverdue = true,
}: {
  stats?: DashboardStats;
  overdue?: ImportantDate[];
  loading: boolean;
  /** False when the member cannot see dates (no dates.view). */
  showOverdue?: boolean;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const overdueCount = overdue?.length ?? 0;
  const oldestOverdueDays = overdue?.reduce((max, d) => Math.max(max, Math.abs(d.daysUntil)), 0) ?? 0;

  return (
    <section
      aria-label={t("org.home.summary.aria")}
      className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-px overflow-hidden rounded-de-lg border border-de-border bg-de-border font-de-sans"
    >
      <Cell
        icon={<FileText strokeWidth={1.75} aria-hidden="true" />}
        label={t("org.home.summary.documents")}
        loading={loading}
        value={formatCount(stats?.totalDocuments ?? 0, locale)}
        meta={
          stats?.recentDocuments ? (
            t.rich("org.home.summary.recent", {
              count: formatCount(stats.recentDocuments, locale),
              positive: (chunks) => <span className="font-medium text-de-success">{chunks}</span>,
            })
          ) : (
            t("org.home.summary.noneRecent")
          )
        }
      />
      <Cell
        icon={<Folder strokeWidth={1.75} aria-hidden="true" />}
        label={t("org.home.summary.folders")}
        loading={loading}
        value={formatCount(stats?.totalFolders ?? 0, locale)}
      />
      {showOverdue && (
        <Cell
          icon={<AlertCircle strokeWidth={1.75} aria-hidden="true" />}
          label={t("org.home.summary.overdue")}
          alert={overdueCount > 0}
          value={formatCount(overdueCount, locale)}
          meta={
            overdueCount > 0 ? (
              <span className="text-de-ink">
                {t("org.home.summary.oldestOverdue", { days: oldestOverdueDays })}
              </span>
            ) : (
              t("org.home.summary.noneOverdue")
            )
          }
        />
      )}
      <Cell
        icon={<HardDrive strokeWidth={1.75} aria-hidden="true" />}
        label={t("org.home.summary.storage")}
        loading={loading}
        value={formatStorage(stats?.storageUsed ?? 0, locale)}
        meta={t("org.home.summary.storageMeta")}
      />
    </section>
  );
}
