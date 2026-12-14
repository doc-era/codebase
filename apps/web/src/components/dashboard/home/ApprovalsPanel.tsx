"use client";

import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { useTranslations } from "next-intl";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { CheckCircle2, FileText } from "lucide-react";
import { Badge, buttonClass, Panel, PanelEmpty, PanelError, PanelHeader, SkeletonLine } from "@/components/de";
import { getDocumentUrl } from "@/lib/baseUtils";
import { usePendingApprovalsQuery } from "@/hooks/api/workflows/approvals/use-pending-approvals.query";

const VISIBLE_ROWS = 3;

export function ApprovalsPanel({ orgId }: { orgId: string }) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const { data, isLoading, isError, refetch, isRefetching } = usePendingApprovalsQuery({ orgId });
  const workflows = data?.workflows ?? [];
  const total = data?.pagination?.total ?? workflows.length;

  return (
    <Panel aria-labelledby="home-aprovacoes">
      <PanelHeader
        size="sm"
        titleId="home-aprovacoes"
        title={t("org.home.approvals.title")}
        actions={
          total > 0 ? (
            <Badge tone="info" dot={false} className="font-de-mono">
              {total}
            </Badge>
          ) : undefined
        }
      />
      {isLoading ? (
        <div className="flex flex-col gap-3 px-5 py-4" aria-busy="true" aria-label={t("org.home.approvals.loading")}>
          {[0, 1, 2].map((i) => (
            <SkeletonLine key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : isError && !data ? (
        <PanelError title={t("org.home.approvals.loadError")} onRetry={refetch} retrying={isRefetching} />
      ) : workflows.length === 0 ? (
        <PanelEmpty icon={<CheckCircle2 strokeWidth={1.75} />} title={t("org.home.approvals.emptyTitle")}>
          {t("org.home.approvals.emptyBody")}
        </PanelEmpty>
      ) : (
        <>
          <ul className="m-0 list-none p-0">
            {workflows.slice(0, VISIBLE_ROWS).map((workflow) => {
              const step = workflow.currentStep;
              const overdue = step?.dueAt && new Date(step.dueAt) < new Date();
              return (
                <li key={workflow.id} className="flex items-center gap-3 border-t border-de-border px-5 py-3.5 first:border-t-0">
                  <span className="grid size-8 shrink-0 place-items-center rounded-de-sm bg-de-surface-sunken text-de-ink-muted">
                    <FileText className="size-4" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-de-ink">{workflow.document.name}</div>
                    <div className="text-xs leading-4 text-de-ink-muted">
                      {step ? t("org.home.approvals.step", { order: step.stepOrder, name: step.stepName }) : workflow.policy?.name}
                      {" · "}
                      {overdue ? (
                        <span className="font-medium text-de-danger">
                          {t("org.home.approvals.overdue", {
                            when: formatDistanceToNow(new Date(step!.dueAt!), { addSuffix: true, locale: dateLocale }),
                          })}
                        </span>
                      ) : (
                        formatDistanceToNow(new Date(workflow.createdAt), { addSuffix: true, locale: dateLocale })
                      )}
                    </div>
                  </div>
                  <Link
                    href={getDocumentUrl(orgId, workflow.document.id, "document")}
                    className={buttonClass({ variant: "secondary", size: "sm" })}
                    aria-label={t("org.home.approvals.reviewAria", { name: workflow.document.name })}
                  >
                    {t("org.home.approvals.review")}
                  </Link>
                </li>
              );
            })}
          </ul>
          {total > VISIBLE_ROWS && (
            <div className="border-t border-de-border px-5 py-3 text-[13px]">
              <Link href={`/dashboard/${orgId}/approvals`} className="font-medium text-de-brand-ink hover:underline">
                {t("org.home.approvals.seeAll", { total })}
              </Link>
            </div>
          )}
        </>
      )}
    </Panel>
  );
}
