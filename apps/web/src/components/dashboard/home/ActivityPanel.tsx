"use client";

import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { History } from "lucide-react";
import { Avatar, Panel, PanelEmpty, PanelError, PanelHeader, SkeletonLine } from "@/components/de";
import { getDocumentUrl } from "@/lib/baseUtils";
import { useRecentActivitiesQuery } from "@/hooks/api/dashboard/use-recent-activities.query";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import type { RecentActivity } from "@/types/dashboard";
import { contentCreatorInitials, contentCreatorName } from "@/lib/content-creator";

function describe(activity: RecentActivity) {
  const meta = activity.metadata ?? {};
  switch (activity.type) {
    case "version_uploaded":
      return meta.versionNumber ? `enviou a versão ${meta.versionNumber} de` : "enviou uma nova versão de";
    case "date_resolved":
      return meta.dateLabel ? `resolveu o prazo “${meta.dateLabel}” em` : "resolveu um prazo em";
    case "document_created":
    default:
      return "criou";
  }
}

export function ActivityPanel({ orgId }: { orgId: string }) {
  const dateLocale = useDateFnsLocale();
  const { data, isLoading, isError, refetch, isRefetching } = useRecentActivitiesQuery({ organizationId: orgId, limit: 6 });
  const activities = data?.activities ?? [];

  return (
    <Panel aria-labelledby="home-atividade">
      <PanelHeader
        size="sm"
        titleId="home-atividade"
        title="Atividade recente"
        actions={
          <OrganizationPermissionGuard permission="audit.view">
            <Link href={`/dashboard/${orgId}/audit`} className="text-[13px] font-medium text-de-brand-ink hover:underline">
              Ver auditoria
            </Link>
          </OrganizationPermissionGuard>
        }
      />
      {isLoading ? (
        <div className="flex flex-col gap-3 px-5 py-4" aria-busy="true" aria-label="Carregando atividades">
          {[0, 1, 2, 3].map((i) => (
            <SkeletonLine key={i} className="h-9 w-full" />
          ))}
        </div>
      ) : isError && !data ? (
        <PanelError title="Não foi possível carregar a atividade" onRetry={refetch} retrying={isRefetching} />
      ) : activities.length === 0 ? (
        <PanelEmpty icon={<History strokeWidth={1.75} />} title="Nenhuma atividade nos últimos 7 dias">
          Documentos criados, novas versões e prazos resolvidos aparecem aqui.
        </PanelEmpty>
      ) : (
        <ul className="m-0 list-none p-0">
          {activities.map((activity) => {
            const name = contentCreatorName(activity.user);
            return (
              <li key={activity.id} className="flex gap-3 border-t border-de-border px-5 py-3 first:border-t-0">
                <Avatar initials={contentCreatorInitials(activity.user)} />
                <div className="min-w-0 flex-1 text-[13px] leading-[18px] text-de-ink">
                  <p className="m-0">
                    <span className="font-semibold">{name}</span> {describe(activity)}{" "}
                    <Link
                      href={getDocumentUrl(orgId, activity.documentId, "document")}
                      className="font-medium text-de-ink underline-offset-2 hover:text-de-brand-ink hover:underline"
                    >
                      {activity.documentName}
                    </Link>
                  </p>
                  <time dateTime={activity.timestamp} className="mt-0.5 block text-xs leading-4 text-de-ink-subtle">
                    {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true, locale: dateLocale })}
                  </time>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
