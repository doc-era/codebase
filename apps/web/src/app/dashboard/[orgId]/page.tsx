"use client";

import { use } from "react";
import { FileText, Folder, AlertCircle, HardDrive } from "lucide-react";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { StatCard } from "@/components/dashboard/StatCard";
import { OverdueDatesCard } from "@/components/dashboard/OverdueDatesCard";
import { UpcomingDatesCard } from "@/components/dashboard/UpcomingDatesCard";
import { RecentActivitiesCard } from "@/components/dashboard/RecentActivitiesCard";
import { DocumentsChartCard } from "@/components/dashboard/DocumentsChartCard";
import { DatesStatusCard } from "@/components/dashboard/DatesStatusCard";
import { DocumentsByDepartmentCard } from "@/components/dashboard/DocumentsByDepartmentCard";
import { ImportantDatesCalendar } from "@/components/dashboard/ImportantDatesCalendar";
import { useDashboardStatsQuery } from "@/hooks/api/dashboard/use-dashboard-stats.query";
import { useImportantDatesQuery } from "@/hooks/api/dashboard/use-important-dates.query";
import { formatBytes } from "@/lib/baseUtils";
import { WorkflowsFeatureGate } from "@/components/workflows/WorkflowsFeatureGate";
import { PendingApprovalsCard } from "@/components/dashboard/PendingApprovalsCard";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default function DashboardPage({ params }: Props) {
  const { orgId } = use(params);

  const { data: stats, isLoading: isLoadingStats } = useDashboardStatsQuery({
    organizationId: orgId as string,
  });

  const { data: overdueDates } = useImportantDatesQuery({
    organizationId: orgId as string,
    type: "overdue",
    limit: 100, // Get all to count
  });

  const overdueCount = overdueDates?.dates?.length || 0;

  return (
    <div className="space-y-6 @container">
      {/* Header com Quick Actions */}
      <DashboardHeader overdueCount={overdueCount} orgId={orgId} />

      {/* Grid de Estatísticas (4 cards) */}
      <div className="grid gap-4 @[600px]:grid-cols-2 @[900px]:grid-cols-4">
        <StatCard
          icon={FileText}
          title="Documentos"
          value={isLoadingStats ? "..." : stats?.totalDocuments || 0}
          subtitle={
            stats?.recentDocuments
              ? `${stats.recentDocuments} adicionados nos últimos 7 dias`
              : undefined
          }
        />
        <StatCard
          icon={Folder}
          title="Pastas"
          value={isLoadingStats ? "..." : stats?.totalFolders || 0}
        />
        <StatCard
          icon={AlertCircle}
          title="Datas Vencidas"
          value={overdueCount}
          alert={overdueCount > 0}
        />
        <StatCard
          icon={HardDrive}
          title="Armazenamento"
          value={isLoadingStats ? "..." : formatBytes(stats?.storageUsed || 0)}
        />
      </div>

      {/* Calendário de Datas Importantes */}
      <ImportantDatesCalendar orgId={orgId} />

      <div className="grid gap-4 @[900px]:grid-cols-2">
        <OverdueDatesCard orgId={orgId} />
        <UpcomingDatesCard orgId={orgId} />
      </div>

      {/* Grid 2 colunas */}
      <div className="grid gap-4 @[900px]:grid-cols-2">
        {/* Coluna Esquerda */}
        <div className="space-y-4">
          <WorkflowsFeatureGate orgId={orgId as string}>
            <PendingApprovalsCard orgId={orgId} />
          </WorkflowsFeatureGate>

          <RecentActivitiesCard orgId={orgId} />
        </div>

        {/* Coluna Direita */}
        <div className="space-y-4">
          <DocumentsChartCard orgId={orgId} />
          <DatesStatusCard orgId={orgId} />
          <DocumentsByDepartmentCard orgId={orgId} />
        </div>
      </div>
    </div>
  );
}
