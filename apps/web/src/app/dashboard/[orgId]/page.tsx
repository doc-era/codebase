"use client";

import { use } from "react";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useDashboardStatsQuery } from "@/hooks/api/dashboard/use-dashboard-stats.query";
import { useImportantDatesQuery } from "@/hooks/api/dashboard/use-important-dates.query";
import { WorkflowsFeatureGate } from "@/components/workflows/WorkflowsFeatureGate";
import { HomeHeader } from "@/components/dashboard/home/HomeHeader";
import { SummaryStrip } from "@/components/dashboard/home/SummaryStrip";
import { DeadlinesPanel } from "@/components/dashboard/home/DeadlinesPanel";
import { ApprovalsPanel } from "@/components/dashboard/home/ApprovalsPanel";
import { ActivityPanel } from "@/components/dashboard/home/ActivityPanel";
import { InsightsRow } from "@/components/dashboard/home/InsightsRow";
import { OnboardingPanel } from "@/components/dashboard/home/OnboardingPanel";
import { Panel, PanelError } from "@/components/de";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default function DashboardPage({ params }: Props) {
  const { orgId } = use(params);
  const { currentOrganization } = useOrganization();
  const orgName = currentOrganization?.name;

  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
    refetch: refetchStats,
    isRefetching: statsRefetching,
  } = useDashboardStatsQuery({
    organizationId: orgId,
  });

  const {
    data: overdueData,
    isLoading: overdueLoading,
    isError: overdueError,
    refetch: refetchOverdue,
  } = useImportantDatesQuery({
    organizationId: orgId,
    type: "overdue",
    limit: 100,
  });
  const overdue = overdueData?.dates;

  const isNewOrganization = !statsLoading && stats?.totalDocuments === 0;

  return (
    <div className="flex flex-col gap-6 font-de-sans text-sm text-de-ink">
      <HomeHeader orgId={orgId} orgName={orgName} />

      {isNewOrganization ? (
        <OnboardingPanel orgId={orgId} orgName={orgName} />
      ) : (
        <>
          {statsError && !stats ? (
            <Panel aria-label="Resumo">
              <PanelError title="Não foi possível carregar o resumo" onRetry={refetchStats} retrying={statsRefetching} />
            </Panel>
          ) : (
            <SummaryStrip stats={stats} overdue={overdue} loading={statsLoading} />
          )}

          <div className="flex flex-wrap items-stretch gap-6">
            <DeadlinesPanel
              orgId={orgId}
              overdue={overdue}
              overdueLoading={overdueLoading}
              overdueError={overdueError && !overdueData}
              onRetryOverdue={refetchOverdue}
              documentsWithoutDates={stats?.documentsWithoutDates}
            />
            <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-6">
              <WorkflowsFeatureGate orgId={orgId}>
                <ApprovalsPanel orgId={orgId} />
              </WorkflowsFeatureGate>
              <ActivityPanel orgId={orgId} />
            </div>
          </div>

          <InsightsRow
            orgId={orgId}
            stats={stats}
            statsLoading={statsLoading}
            statsError={statsError && !stats}
            onRetryStats={refetchStats}
          />
        </>
      )}
    </div>
  );
}
