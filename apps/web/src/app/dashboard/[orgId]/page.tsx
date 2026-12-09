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
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { Panel, PanelEmpty, PanelError } from "@/components/de";
import { LayoutDashboard } from "lucide-react";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default function DashboardPage({ params }: Props) {
  const { orgId } = use(params);
  const { currentOrganization, hasPermission, isLoading: orgLoading } = useOrganization();
  const orgName = currentOrganization?.name;
  // Permissions are known once the organization is loaded; until then nothing
  // below fires, so members without access never hit a 403.
  const permissionsReady = !orgLoading && !!currentOrganization;
  const canViewDocuments = permissionsReady && hasPermission("documents.view");
  const canViewDates = permissionsReady && hasPermission("dates.view");

  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
    refetch: refetchStats,
    isRefetching: statsRefetching,
  } = useDashboardStatsQuery({
    organizationId: orgId,
    enabled: canViewDocuments,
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
    enabled: canViewDates,
  });
  const overdue = overdueData?.dates;

  const isNewOrganization = canViewDocuments && !statsLoading && stats?.totalDocuments === 0;

  return (
    <div className="flex flex-col gap-6 font-de-sans text-sm text-de-ink">
      <HomeHeader orgId={orgId} orgName={orgName} />

      {!permissionsReady ? null : !canViewDocuments && !canViewDates ? (
        <>
          <Panel aria-label="Painel">
            <PanelEmpty icon={<LayoutDashboard strokeWidth={1.75} />} title="Sem acesso a documentos e prazos">
              Seu perfil de acesso não permite ver documentos nem prazos, por isso o resumo do painel não aparece. Se precisar, peça acesso a um
              administrador da organização.
            </PanelEmpty>
          </Panel>
          <OrganizationPermissionGuard permission="workflows.read">
            <WorkflowsFeatureGate orgId={orgId}>
              <ApprovalsPanel orgId={orgId} />
            </WorkflowsFeatureGate>
          </OrganizationPermissionGuard>
        </>
      ) : isNewOrganization ? (
        <OnboardingPanel orgId={orgId} orgName={orgName} />
      ) : (
        <>
          {canViewDocuments &&
            (statsError && !stats ? (
              <Panel aria-label="Resumo">
                <PanelError title="Não foi possível carregar o resumo" onRetry={refetchStats} retrying={statsRefetching} />
              </Panel>
            ) : (
              <SummaryStrip stats={stats} overdue={overdue} loading={statsLoading} showOverdue={canViewDates} />
            ))}

          <div className="flex flex-wrap items-stretch gap-6">
            <OrganizationPermissionGuard permission="dates.view">
              <DeadlinesPanel
                orgId={orgId}
                overdue={overdue}
                overdueLoading={overdueLoading}
                overdueError={overdueError && !overdueData}
                onRetryOverdue={refetchOverdue}
                documentsWithoutDates={stats?.documentsWithoutDates}
              />
            </OrganizationPermissionGuard>
            <div className="flex min-w-0 flex-[1_1_340px] flex-col gap-6">
              <OrganizationPermissionGuard permission="workflows.read">
                <WorkflowsFeatureGate orgId={orgId}>
                  <ApprovalsPanel orgId={orgId} />
                </WorkflowsFeatureGate>
              </OrganizationPermissionGuard>
              <OrganizationPermissionGuard permission="documents.view">
                <ActivityPanel orgId={orgId} />
              </OrganizationPermissionGuard>
            </div>
          </div>

          <OrganizationPermissionGuard permission="documents.view">
            <InsightsRow
              orgId={orgId}
              stats={stats}
              statsLoading={statsLoading}
              statsError={statsError && !stats}
              onRetryStats={refetchStats}
            />
          </OrganizationPermissionGuard>
        </>
      )}
    </div>
  );
}
