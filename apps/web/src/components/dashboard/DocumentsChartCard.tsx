"use client";

import { TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboardChartsQuery } from "@/hooks/api/dashboard/use-dashboard-charts.query";
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

const chartConfig = {
  count: {
    label: "Documentos",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig;

type Props = {
  orgId: string;
};

export const DocumentsChartCard = ({ orgId }: Props) => {
  const { data, isLoading } = useDashboardChartsQuery({
    organizationId: orgId,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <TrendingUp className="h-4 w-4" />
          Documentos por Mês
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading && (
          <div className="space-y-3 h-[250px] flex flex-col justify-end">
            <div className="flex items-end gap-2 h-full">
              {[40, 60, 45, 80, 55, 70].map((height, i) => (
                <Skeleton
                  key={i}
                  variant="rectangular"
                  className="flex-1"
                  style={{ height: `${height}%` }}
                />
              ))}
            </div>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Skeleton key={i} variant="text" className="h-3 flex-1" />
              ))}
            </div>
          </div>
        )}

        {!isLoading && data?.documentsPerMonth && data.documentsPerMonth.length > 0 && (
          <ChartContainer config={chartConfig}>
            <BarChart accessibilityLayer data={data.documentsPerMonth}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" className="stroke-muted" />
              <XAxis
                dataKey="month"
                tickLine={false}
                tickMargin={10}
                axisLine={false}
                tickFormatter={(value) => value.slice(0, 7)}
                className="text-xs sm:text-sm"
              />
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent hideLabel />}
              />
              <Bar dataKey="count" fill="var(--color-count)" radius={8} />
            </BarChart>
          </ChartContainer>
        )}

        {!isLoading && (!data?.documentsPerMonth || data.documentsPerMonth.length === 0) && (
          <div className="h-[250px] flex items-center justify-center text-muted-foreground text-sm">
            Sem dados disponíveis
          </div>
        )}
      </CardContent>
    </Card>
  );
};
