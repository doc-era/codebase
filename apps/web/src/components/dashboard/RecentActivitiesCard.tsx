"use client";

import Link from "next/link";
import { Activity, FileText, Upload, CheckCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { useRecentActivitiesQuery } from "@/hooks/api/dashboard/use-recent-activities.query";
import { getDocumentUrl } from "@/lib/baseUtils";
import { formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { RecentActivity } from "../../types/dashboard";

type Props = {
  orgId: string;
};

export const RecentActivitiesCard = ({ orgId }: Props) => {
  const { data, isLoading } = useRecentActivitiesQuery({
    organizationId: orgId,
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
              <div key={i} className="flex items-start gap-3">
                <Skeleton variant="circular" className="h-4 w-4 mt-0.5" />
                <div className="flex-1 space-y-2">
                  <Skeleton variant="text" className="h-4 w-full" />
                  <Skeleton variant="text" className="h-3 w-2/3" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!isLoading && data?.activities && data.activities.length === 0 && (
          <Empty className="py-8 sm:py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Activity className="h-6 w-6 sm:h-8 sm:w-8" />
              </EmptyMedia>
              <EmptyTitle>Nenhuma atividade recente</EmptyTitle>
              <EmptyDescription>
                Nenhuma atividade nos últimos 7 dias
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}

        {!isLoading && data?.activities && data.activities.length > 0 && (
          <div className="space-y-2 sm:space-y-3">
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
                  className="flex items-start gap-3 p-2 sm:p-2.5 rounded-lg hover:bg-muted/50 active:bg-muted transition-all duration-200 group"
                >
                  <div className="mt-0.5 rounded-md p-1 bg-muted/50 group-hover:bg-muted transition-colors duration-200">
                    <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-muted-foreground group-hover:text-primary transition-colors duration-200" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <p className="text-sm leading-relaxed">
                      {getActivityText(activity)}{" "}
                      <span className="font-medium text-foreground">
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
};
