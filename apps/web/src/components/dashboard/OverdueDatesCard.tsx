"use client";

import Link from "next/link";
import { AlertCircle, FileText, ExternalLink } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useParams } from "next/navigation";
import { useImportantDatesQuery } from "@/hooks/api/dashboard/use-important-dates.query";
import { getDocumentUrl } from "@/lib/baseUtils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { parseDate } from "@/lib/baseUtils";

export function OverdueDatesCard() {
  const { orgId } = useParams();

  const { data, isLoading } = useImportantDatesQuery({
    organizationId: orgId as string,
    type: "overdue",
    limit: 5,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-destructive" />
          Datas Vencidas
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
            <AlertCircle className="h-12 w-12 text-muted-foreground mb-2" />
            <p className="text-sm font-medium">Nenhuma data vencida</p>
            <p className="text-xs text-muted-foreground">
              Todas as datas importantes estão em dia!
            </p>
          </div>
        )}

        {!isLoading && data?.dates && data.dates.length > 0 && (
          <div className="space-y-3">
            {data.dates.map((date) => (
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
                      {format(parseDate(date.date), "dd 'de' MMMM 'de' yyyy", {
                        locale: ptBR,
                      })}
                    </p>
                  </div>
                  <Badge variant="destructive" className="flex-shrink-0">
                    Vencida há {Math.abs(date.daysUntil)}{" "}
                    {Math.abs(date.daysUntil) === 1 ? "dia" : "dias"}
                  </Badge>
                </div>
              </Link>
            ))}

            {data.dates.length >= 5 && (
              <Button variant="ghost" className="w-full" size="sm">
                <ExternalLink className="mr-2 h-4 w-4" />
                Ver todas as datas vencidas
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
