/**
 * Pieces shared by the Clients and Services screens, built on the Doc Era
 * primitives in components/de (see the "Doc Era — Clientes" mockups).
 */
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, ChevronRight, Lock, Search } from "lucide-react";
import { Badge, Button, buttonClass, Panel, PanelEmpty, PanelError, SkeletonLine } from "@/components/de";
import { useProductsErrorMessage, type ProductStatus } from "@/hooks/use-product";
import { deInputClass } from "@/components/settings/SettingsSection";
import { cn } from "@/lib/utils";

export const inputClass = cn(deInputClass, "max-w-none");
export const textareaClass = cn(inputClass, "h-auto min-h-[76px] py-2");
export const thClass =
  "border-b border-de-border bg-de-surface-sunken px-4 py-2.5 text-left text-[11px] leading-4 font-semibold tracking-[0.06em] whitespace-nowrap text-de-ink-muted uppercase";
export const tdClass = "h-12 border-b border-de-border px-4 py-1.5 [tr:last-child>&]:border-b-0";
export const dialogClass = "font-de-sans text-de-ink";
export const dialogTitleClass = "font-de-display";
export const labelClass = "text-[13px] leading-[18px] font-medium text-de-ink";
export const linkClass =
  "rounded-de-xs font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring";

export function initialsOf(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase();
}

export function ActiveBadge({ active }: { active: boolean }) {
  const t = useTranslations();
  return <Badge tone={active ? "success" : "neutral"}>{active ? t("org.ui.active") : t("org.ui.inactive")}</Badge>;
}

export function PageHeader({
  title,
  crumbs,
  badge,
  description,
  actions,
}: {
  title: ReactNode;
  crumbs?: { label: string; href?: string }[];
  badge?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        {crumbs && (
          <ol className="m-0 flex list-none flex-wrap items-center gap-1.5 p-0 text-[13px] text-de-ink-muted">
            {crumbs.map((crumb, i) => (
              <li key={crumb.label} className="flex items-center gap-1.5">
                {i > 0 && <ChevronRight className="size-3.5 text-de-ink-subtle" aria-hidden="true" />}
                {crumb.href ? (
                  <Link href={crumb.href} className="rounded-de-xs hover:text-de-brand-ink hover:underline">
                    {crumb.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="font-medium text-de-ink">
                    {crumb.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="m-0 font-de-display text-2xl leading-8 font-semibold break-words">{title}</h1>
          {badge}
        </div>
        {description && <p className="m-0 max-w-[68ch] text-de-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function SearchField({
  value,
  onChange,
  label,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder: string;
}) {
  return (
    <label className="relative flex min-w-[200px] flex-[1_1_240px] items-center sm:max-w-[340px]">
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute left-2.5 size-4 text-de-ink-subtle" aria-hidden="true" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(inputClass, "h-8 rounded-de-sm pl-8 text-[13px]")}
      />
    </label>
  );
}

export function NativeSelect({ className, ...props }: ComponentPropsWithoutRef<"select">) {
  return <select className={cn(inputClass, "de-select h-8 w-auto rounded-de-sm pl-2.5 text-[13px]", className)} {...props} />;
}

export function SortHeader({
  label,
  sorted,
  onClick,
}: {
  label: string;
  sorted: false | "asc" | "desc";
  onClick: () => void;
}) {
  const t = useTranslations();
  const Arrow = sorted === "asc" ? ArrowUp : ArrowDown;
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1 uppercase hover:text-de-ink">
      {label}
      {sorted && <Arrow className="size-3" aria-label={sorted === "asc" ? t("org.ui.sortAscending") : t("org.ui.sortDescending")} />}
    </button>
  );
}

export function Pagination({
  page,
  totalPages,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  totalPages: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
}) {
  const t = useTranslations();
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-de-border px-4 py-3">
      <label className="mr-auto flex items-center gap-2 text-[13px] text-de-ink-muted">
        {t("org.ui.perPage")}
        <NativeSelect value={pageSize} onChange={(e) => onPageSizeChange(Number(e.target.value))}>
          {[10, 25, 50, 100].map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </NativeSelect>
      </label>
      <Button size="sm" onClick={() => onPageChange(page - 1)} disabled={page <= 1}>
        {t("org.ui.previous")}
      </Button>
      <span className="font-de-mono text-xs text-de-ink-muted tabular-nums">
        {page} / {totalPages || 1}
      </span>
      <Button size="sm" onClick={() => onPageChange(page + 1)} disabled={page >= (totalPages || 1)}>
        {t("org.ui.next")}
      </Button>
    </div>
  );
}

/** Full-page notice, for a missing product or permission. */
export function Notice({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
  return (
    <Panel>
      <PanelEmpty icon={icon} title={title}>
        {children}
      </PanelEmpty>
    </Panel>
  );
}

/**
 * What the Clients/Services pages show instead of their content while the
 * Customer Management product isn't known to be active: a skeleton while the
 * plan loads, an error with retry if it failed, the "not active" notice only
 * when the plan really lacks it.
 */
export function CustomerProductFallback({
  status,
  onRetry,
  retrying,
}: {
  status: Exclude<ProductStatus, "active">;
  onRetry: () => void;
  retrying: boolean;
}) {
  const t = useTranslations();
  const productsError = useProductsErrorMessage();
  if (status === "loading") {
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label={t("org.ui.loading")}>
        <SkeletonLine className="h-16 w-full" />
        <SkeletonLine className="h-64 w-full" />
      </div>
    );
  }
  if (status === "error") {
    return (
      <Panel>
        <PanelError title={t("org.ui.planCheckError")} onRetry={onRetry} retrying={retrying}>
          {productsError}
        </PanelError>
      </Panel>
    );
  }
  return (
    <Notice icon={<Lock strokeWidth={1.75} />} title={t("org.ui.customerProductInactiveTitle")}>
      {t("org.ui.customerProductInactive")}
    </Notice>
  );
}

export const iconButtonClass = buttonClass({ variant: "ghost", size: "sm", className: "w-8 shrink-0 px-0" });
