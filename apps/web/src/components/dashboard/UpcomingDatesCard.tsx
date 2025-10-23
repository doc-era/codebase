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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useParams } from "next/navigation";
import { useImportantDatesQuery } from "@/hooks/api/dashboard/use-important-dates.query";
import { getDocumentUrl, parseDate, getDateUrgency } from "@/lib/baseUtils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export function UpcomingDatesCard() {
  const { orgId } = useParams();

  const { data, isLoading } = useImportantDatesQuery({
    organizationId: orgId as string,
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
              <div key={i} className="h-16 bg-muted animate-pulse rounded-md" />
            ))}
          </div>
        )}

        {!isLoading && data?.dates && data.dates.length === 0 && (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <Calendar className="h-12 w-12 text-muted-foreground mb-2" />
            <p className="text-sm font-medium">Nenhuma data próxima</p>
            <p className="text-xs text-muted-foreground">
              Nenhuma data importante nos próximos 30 dias
            </p>
          </div>
        )}

        {!isLoading && data?.dates && data.dates.length > 0 && (
          <div className="space-y-3">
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
                  className="block p-3 border rounded-md hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <FileText className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                        <p className="font-medium text-sm truncate">
                          {date.documentName}
                        </p>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {date.label}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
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
                      className="flex-shrink-0 flex items-center gap-1"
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
              <Button variant="ghost" className="w-full" size="sm">
                <ExternalLink className="mr-2 h-4 w-4" />
                Ver todas as próximas datas
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
