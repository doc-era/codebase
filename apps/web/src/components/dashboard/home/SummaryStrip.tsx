import type { ReactNode } from "react";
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
  const overdueCount = overdue?.length ?? 0;
  const oldestOverdueDays = overdue?.reduce((max, d) => Math.max(max, Math.abs(d.daysUntil)), 0) ?? 0;

  return (
    <section
      aria-label="Resumo"
      className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-px overflow-hidden rounded-de-lg border border-de-border bg-de-border font-de-sans"
    >
      <Cell
        icon={<FileText strokeWidth={1.75} aria-hidden="true" />}
        label="Documentos"
        loading={loading}
        value={formatCount(stats?.totalDocuments ?? 0)}
        meta={
          stats?.recentDocuments ? (
            <>
              <span className="font-medium text-de-success">+{formatCount(stats.recentDocuments)}</span> nos últimos 7 dias
            </>
          ) : (
            "Nenhum novo nos últimos 7 dias"
          )
        }
      />
      <Cell
        icon={<Folder strokeWidth={1.75} aria-hidden="true" />}
        label="Pastas"
        loading={loading}
        value={formatCount(stats?.totalFolders ?? 0)}
      />
      {showOverdue && (
        <Cell
          icon={<AlertCircle strokeWidth={1.75} aria-hidden="true" />}
          label="Prazos vencidos"
          alert={overdueCount > 0}
          value={formatCount(overdueCount)}
          meta={
            overdueCount > 0 ? (
              <span className="text-de-ink">
                {oldestOverdueDays === 1
                  ? "O mais antigo venceu ontem"
                  : `O mais antigo venceu há ${oldestOverdueDays} dias`}
              </span>
            ) : (
              "Nenhum prazo vencido"
            )
          }
        />
      )}
      <Cell
        icon={<HardDrive strokeWidth={1.75} aria-hidden="true" />}
        label="Armazenamento"
        loading={loading}
        value={formatStorage(stats?.storageUsed ?? 0)}
        meta="usados pela organização"
      />
    </section>
  );
}
