"use client";

import Link from "next/link";
import {
  Calendar,
  FileText,
  ExternalLink,
  Clock,
  AlertCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useImportantDatesQuery } from "@/hooks/api/dashboard/use-important-dates.query";
import { getDocumentUrl, parseDate, getDateUrgency } from "@/lib/baseUtils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

type Props = {
  orgId: string;
};
export const UpcomingDatesCard = ({ orgId }: Props) => {
  const { data, isLoading } = useImportantDatesQuery({
    organizationId: orgId,
    type: "upcoming",
    limit: 5,
  });

  const getBadgeVariant = (urgency: string) => {
    if (urgency === "urgent") return "destructive";
    if (urgency === "warning") return "secondary";
    return "outline";
  };

  const getBadgeIcon = (urgency: string) => {
    if (urgency === "urgent") return AlertCircle;
    return Clock;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Calendar className="h-4 w-4" />
          Próximas Datas Importantes
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading && (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-start gap-3 p-3 border rounded-md">
                <Skeleton variant="circular" className="h-4 w-4 mt-0.5" />
                <div className="flex-1 space-y-2">
                  <Skeleton variant="text" className="h-4 w-full" />
                  <Skeleton variant="text" className="h-3 w-2/3" />
                </div>
                <Skeleton variant="rectangular" className="h-5 w-20 rounded-full" />
              </div>
            ))}
          </div>
        )}

        {!isLoading && data?.dates && data.dates.length === 0 && (
          <Empty className="py-8 sm:py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <Calendar className="h-6 w-6 sm:h-8 sm:w-8" />
              </EmptyMedia>
              <EmptyTitle>Nenhuma data próxima</EmptyTitle>
              <EmptyDescription>
                Nenhuma data importante nos próximos 30 dias
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}

        {!isLoading && data?.dates && data.dates.length > 0 && (
          <div className="space-y-2 sm:space-y-3">
            {data.dates.map((date) => {
              const urgency = getDateUrgency(date.date, date.resolved);
              const BadgeIcon = getBadgeIcon(urgency);
              const isDelayed = date.daysUntil < 0;

              return (
                <Link
                  key={date.id}
                  href={getDocumentUrl(
                    orgId as string,
                    date.documentId,
                    "document"
                  )}
                  className="block p-3 sm:p-3.5 border rounded-lg hover:bg-muted/50 active:bg-muted transition-all duration-200 group"
                >
                  <div className="flex items-start justify-between gap-2 sm:gap-3">
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <FileText className="h-3.5 w-3.5 sm:h-4 sm:w-4 flex-shrink-0 text-muted-foreground group-hover:text-primary transition-colors duration-200" />
                        <p className="font-medium text-sm truncate">
                          {date.documentName}
                        </p>
                      </div>
                      <p className="text-sm text-muted-foreground leading-relaxed">
                        {date.label}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {format(
                          parseDate(date.date),
                          "dd 'de' MMMM 'de' yyyy",
                          {
                            locale: ptBR,
                          }
                        )}
                      </p>
                    </div>
                    <Badge
                      variant={getBadgeVariant(urgency)}
                      className="flex-shrink-0 flex items-center gap-1 shadow-sm"
                    >
                      <BadgeIcon className="h-3 w-3" />
                      {isDelayed
                        ? `Vencida há ${Math.abs(date.daysUntil)} ${Math.abs(date.daysUntil) === 1 ? "dia" : "dias"}`
                        : `${date.daysUntil} ${date.daysUntil === 1 ? "dia" : "dias"}`}
                    </Badge>
                  </div>
                </Link>
              );
            })}

            {data.dates.length >= 5 && (
              <Button 
                variant="ghost" 
                className="w-full mt-2 transition-all duration-200 hover:bg-muted/50" 
                size="sm"
              >
                <ExternalLink className="mr-2 h-4 w-4" />
                Ver todas as próximas datas
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
