"use client";

import Link from "next/link";
import { ClipboardCheck, ClipboardList, FileText, PartyPopper, PenLine } from "lucide-react";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePortalDocuments } from "@/hooks/use-portal-documents";
import { usePortalMe } from "@/hooks/use-portal-me";
import { usePortalRequests } from "@/hooks/use-portal-requests";
import { usePortalSignatures } from "@/hooks/use-portal-signatures";
import { usePortalTasks } from "@/hooks/use-portal-tasks";
import { usePortalDueLabel, usePortalFirm, usePortalFormat } from "@/i18n/use-portal-format";
import { daysBetween } from "@/lib/dates";

type PendingKind = "task" | "request" | "signature";

const KIND_LABEL: Record<PendingKind, MessageKey> = {
  task: "portal.home.kind.task",
  request: "portal.home.kind.request",
  signature: "portal.home.kind.signature",
};

const KIND_ACTION: Record<PendingKind, MessageKey> = {
  task: "portal.home.action.task",
  request: "portal.home.action.request",
  signature: "portal.home.action.signature",
};

type Pending = {
  key: string;
  kind: PendingKind;
  title: string;
  /** `YYYY-MM-DD`, null when there is no deadline. */
  due: string | null;
  href: string;
  icon: typeof ClipboardCheck;
};

function DueTag({ due, today }: { due: string | null; today: string }) {
  const t = useTranslations();
  const dueLabel = usePortalDueLabel();
  if (!due) return <span className="text-xs text-de-ink-subtle">{t("portal.home.noDue")}</span>;
  const days = daysBetween(today, due);
  if (days < 0) {
    return (
      <span className="inline-flex rounded-de-sm bg-de-danger-soft px-2 py-0.5 text-xs font-medium whitespace-nowrap text-de-danger">
        {t("portal.common.overdue")}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex rounded-de-sm px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
        days <= 3 ? "bg-de-warning-soft text-de-warning" : "bg-de-surface-sunken text-de-ink-muted"
      }`}
    >
      {dueLabel(days)}
    </span>
  );
}

export default function HomePage() {
  const t = useTranslations();
  const { today: todayInZone, dayOf, formatDay, formatInstantDay } = usePortalFormat();
  const firmArgs = usePortalFirm();
  const { data: me } = usePortalMe();
  const tasks = usePortalTasks();
  const requests = usePortalRequests();
  const signatures = usePortalSignatures();
  const documents = usePortalDocuments({ page: 1, limit: 3, search: "" });
  const today = todayInZone();
  const name = me?.representativeName || me?.customerName;

  const loading = tasks.isLoading || requests.isLoading || signatures.isLoading;
  const failed = tasks.isError || requests.isError || signatures.isError;

  const pending: Pending[] = [
    ...(tasks.data ?? [])
      .filter((task) => task.status === "open")
      .map<Pending>((task) => ({
        key: `task-${task.id}`,
        kind: "task",
        title: task.title,
        due: task.dueDate,
        href: "/tarefas",
        icon: ClipboardCheck,
      })),
    ...(requests.data ?? [])
      .filter((r) => r.status === "pending")
      .map<Pending>((r) => ({
        key: `request-${r.id}`,
        kind: "request",
        title: r.title,
        due: r.dueDate ? r.dueDate.slice(0, 10) : null,
        href: "/solicitacoes",
        icon: ClipboardList,
      })),
    ...(signatures.data ?? [])
      .filter((s) => s.status === "pending" && s.canSignNow)
      .map<Pending>((s) => ({
        key: `signature-${s.signerId}`,
        kind: "signature",
        title: s.documentName,
        due: s.expiresAt ? dayOf(s.expiresAt) : null,
        href: `/assinaturas/${s.signerId}`,
        icon: PenLine,
      })),
  ].sort((a, b) => {
    if (a.due === b.due) return 0;
    if (!a.due) return 1;
    if (!b.due) return -1;
    return a.due.localeCompare(b.due);
  });

  const recent = documents.data?.items ?? [];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex min-w-0 flex-col gap-2">
        <h1 className="m-0 font-de-display text-2xl leading-8 font-semibold tracking-[-0.005em]">
          {name ? t("portal.home.greeting", { name }) : t("portal.home.greetingAnonymous")}
        </h1>
        {!loading && !failed && (
          <p className="m-0 text-sm text-de-ink-muted">
            {pending.length === 0
              ? t("portal.home.summaryNone", firmArgs)
              : t("portal.home.summary", { ...firmArgs, count: pending.length })}
          </p>
        )}
      </div>

      <section aria-labelledby="pendencias" className="flex flex-col gap-3">
        <h2 id="pendencias" className="m-0 font-de-display text-[15px] leading-[22px] font-semibold">
          {t("portal.home.pendingTitle")}
        </h2>
        {loading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-20 w-full rounded-de-lg" />
            <Skeleton className="h-20 w-full rounded-de-lg" />
          </div>
        ) : failed ? (
          <p className="m-0 rounded-de-md bg-de-danger-soft px-4 py-3 text-sm text-de-ink">
            {t("portal.home.loadError")}
          </p>
        ) : pending.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-de-lg border border-de-border bg-de-surface px-6 py-10 text-center">
            <span aria-hidden="true" className="grid size-12 place-items-center rounded-de-lg bg-de-success-soft text-de-success">
              <PartyPopper className="size-5" />
            </span>
            <h3 className="m-0 font-de-display text-[15px] leading-[22px] font-semibold">{t("portal.home.allDone")}</h3>
          </div>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {pending.map((item) => (
              <li
                key={item.key}
                className="flex flex-col gap-3 rounded-de-lg border border-de-border bg-de-surface p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-de-md bg-de-brand-soft text-de-brand-ink">
                    <item.icon className="size-4" />
                  </span>
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="text-xs font-medium tracking-[0.04em] text-de-ink-muted uppercase">{t(KIND_LABEL[item.kind])}</span>
                    <span className="font-de-display text-[15px] leading-[22px] font-semibold break-words">{item.title}</span>
                    <span className="flex flex-wrap items-center gap-2">
                      <DueTag due={item.due} today={today} />
                      {item.due && <span className="text-xs text-de-ink-subtle">{formatDay(item.due)}</span>}
                    </span>
                  </div>
                </div>
                <Button asChild variant="outline" className="w-full shrink-0 sm:w-auto">
                  <Link href={item.href} aria-label={t("portal.home.actionLabel", { action: t(KIND_ACTION[item.kind]), title: item.title })}>
                    {t(KIND_ACTION[item.kind])}
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="recentes" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="recentes" className="m-0 font-de-display text-[15px] leading-[22px] font-semibold">
            {t("portal.home.recentTitle")}
          </h2>
          <Link href="/documentos" className="rounded-de-sm text-sm font-medium text-de-brand-ink hover:underline">
            {t("portal.home.seeAll")}
          </Link>
        </div>
        {documents.isLoading ? (
          <Skeleton className="h-36 w-full rounded-de-lg" />
        ) : documents.isError ? (
          <p className="m-0 rounded-de-md bg-de-danger-soft px-4 py-3 text-sm text-de-ink">
            {t("portal.home.documentsLoadError")}
          </p>
        ) : recent.length === 0 ? (
          <p className="m-0 text-sm text-de-ink-muted">{t("portal.home.noDocuments")}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col divide-y divide-de-border rounded-de-lg border border-de-border bg-de-surface p-0">
            {recent.map((doc) => (
              <li key={doc.id}>
                <Link href={`/documentos/${doc.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-de-surface-hover">
                  <FileText className="size-4 shrink-0 text-de-ink-muted" aria-hidden="true" />
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium">{doc.name}</span>
                    <span className="text-xs text-de-ink-subtle">
                      {t("portal.home.sharedOn", { date: formatInstantDay(doc.sharedAt) })}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
