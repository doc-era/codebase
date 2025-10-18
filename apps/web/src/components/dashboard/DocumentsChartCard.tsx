"use client";

import { TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useParams } from "next/navigation";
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

export function DocumentsChartCard() {
  const { orgId } = useParams();

  const { data, isLoading } = useDashboardChartsQuery({
    organizationId: orgId as string,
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
          <div className="h-[250px] bg-muted animate-pulse rounded-md" />
        )}

        {!isLoading && data?.documentsPerMonth && (
          <ChartContainer config={chartConfig}>
            <BarChart accessibilityLayer data={data.documentsPerMonth}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="month"
                tickLine={false}
                tickMargin={10}
                axisLine={false}
                tickFormatter={(value) => value.slice(0, 7)}
              />
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent hideLabel />}
              />
              <Bar dataKey="count" fill="var(--color-count)" radius={8} />
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
