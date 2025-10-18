"use client";

import Link from "next/link";
import { Activity, FileText, Upload, CheckCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useParams } from "next/navigation";
import { useRecentActivitiesQuery } from "@/hooks/api/dashboard/use-recent-activities.query";
import { getDocumentUrl } from "@/lib/baseUtils";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { RecentActivity } from "../../types/dashboard";

export function RecentActivitiesCard() {
  const { orgId } = useParams();

  const { data, isLoading } = useRecentActivitiesQuery({
    organizationId: orgId as string,
    limit: 10,
    days: 7,
  });

  const getActivityIcon = (type: string) => {
    switch (type) {
      case "document_created":
        return FileText;
      case "version_uploaded":
        return Upload;
      case "date_resolved":
        return CheckCircle;
      default:
        return Activity;
    }
  };

  const getActivityText = (activity: RecentActivity) => {
    const user = `${activity.user.firstName} ${activity.user.lastName}`;
    switch (activity.type) {
      case "document_created":
        return `${user} criou o documento`;
      case "version_uploaded":
        return `${user} enviou nova versão`;
      case "date_resolved":
        return `${user} resolveu data importante`;
      default:
        return `${user} realizou uma ação`;
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Activity className="h-4 w-4" />
          Atividades Recentes
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading && (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 bg-muted animate-pulse rounded-md" />
            ))}
          </div>
        )}

        {!isLoading && data?.activities && data.activities.length === 0 && (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Activity className="h-12 w-12 text-muted-foreground mb-2" />
            <p className="text-sm font-medium">Nenhuma atividade recente</p>
            <p className="text-xs text-muted-foreground">
              Nenhuma atividade nos últimos 7 dias
            </p>
          </div>
        )}

        {!isLoading && data?.activities && data.activities.length > 0 && (
          <div className="space-y-3">
            {data.activities.map((activity) => {
              const Icon = getActivityIcon(activity.type);

              return (
                <Link
                  key={activity.id}
                  href={getDocumentUrl(
                    orgId as string,
                    activity.documentId,
                    "document"
                  )}
                  className="flex items-start gap-3 p-2 rounded-md hover:bg-muted/50 transition-colors"
                >
                  <div className="mt-0.5">
                    <Icon className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm">
                      {getActivityText(activity)}{" "}
                      <span className="font-medium">
                        {activity.documentName}
                      </span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(activity.timestamp), {
                        addSuffix: true,
                        locale: ptBR,
                      })}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
