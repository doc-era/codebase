"use client";

import { Building2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useParams } from "next/navigation";
import { useDashboardStatsQuery } from "@/hooks/api/dashboard/use-dashboard-stats.query";

export function DocumentsByDepartmentCard() {
  const { orgId } = useParams();

  const { data, isLoading } = useDashboardStatsQuery({
    organizationId: orgId as string,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Building2 className="h-4 w-4" />
          Documentos por Departamento
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading && (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 bg-muted animate-pulse rounded-md" />
            ))}
          </div>
        )}

        {!isLoading &&
          data?.documentsByDepartment &&
          data.documentsByDepartment.length === 0 && (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Building2 className="h-12 w-12 text-muted-foreground mb-2" />
              <p className="text-sm font-medium">Nenhum departamento</p>
              <p className="text-xs text-muted-foreground">
                Nenhum documento atribuído a departamentos
              </p>
            </div>
          )}

        {!isLoading &&
          data?.documentsByDepartment &&
          data.documentsByDepartment.length > 0 && (
            <div className="space-y-3">
              {data.documentsByDepartment.map((dept) => {
                const maxCount = Math.max(
                  ...data.documentsByDepartment.map((d) => d.count)
                );
                const percentage = (dept.count / maxCount) * 100;

                return (
                  <div key={dept.departmentName} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{dept.departmentName}</span>
                      <span className="text-muted-foreground">
                        {dept.count}
                      </span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2">
                      <div
                        className="bg-primary h-2 rounded-full transition-all"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
      </CardContent>
    </Card>
  );
}
