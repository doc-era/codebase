"use client";

import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { useTranslations } from "next-intl";
import type { Translate } from "@/i18n/translate";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { History } from "lucide-react";
import { Avatar, Panel, PanelEmpty, PanelError, PanelHeader, SkeletonLine } from "@/components/de";
import { getDocumentUrl } from "@/lib/baseUtils";
import { useRecentActivitiesQuery } from "@/hooks/api/dashboard/use-recent-activities.query";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import type { RecentActivity } from "@/types/dashboard";
import { contentCreatorInitials, contentCreatorName } from "@/lib/content-creator";

function describe(t: Translate, activity: RecentActivity) {
  const meta = activity.metadata ?? {};
  switch (activity.type) {
    case "version_uploaded":
      return meta.versionNumber
        ? t("org.home.activity.versionUploadedN", { version: String(meta.versionNumber) })
        : t("org.home.activity.versionUploaded");
    case "date_resolved":
      return meta.dateLabel
        ? t("org.home.activity.dateResolvedLabel", { label: String(meta.dateLabel) })
        : t("org.home.activity.dateResolved");
    case "document_created":
    default:
      return t("org.home.activity.created");
  }
}

export function ActivityPanel({ orgId }: { orgId: string }) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const { data, isLoading, isError, refetch, isRefetching } = useRecentActivitiesQuery({ organizationId: orgId, limit: 6 });
  const activities = data?.activities ?? [];

  return (
    <Panel aria-labelledby="home-atividade">
      <PanelHeader
        size="sm"
        titleId="home-atividade"
        title={t("org.home.activity.title")}
        actions={
          <OrganizationPermissionGuard permission="audit.view">
            <Link href={`/dashboard/${orgId}/audit`} className="text-[13px] font-medium text-de-brand-ink hover:underline">
              {t("org.home.activity.audit")}
            </Link>
          </OrganizationPermissionGuard>
        }
      />
      {isLoading ? (
        <div className="flex flex-col gap-3 px-5 py-4" aria-busy="true" aria-label={t("org.home.activity.loading")}>
          {[0, 1, 2, 3].map((i) => (
            <SkeletonLine key={i} className="h-9 w-full" />
          ))}
        </div>
      ) : isError && !data ? (
        <PanelError title={t("org.home.activity.loadError")} onRetry={refetch} retrying={isRefetching} />
      ) : activities.length === 0 ? (
        <PanelEmpty icon={<History strokeWidth={1.75} />} title={t("org.home.activity.emptyTitle")}>
          {t("org.home.activity.emptyBody")}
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
                    <span className="font-semibold">{name}</span> {describe(t, activity)}{" "}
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
