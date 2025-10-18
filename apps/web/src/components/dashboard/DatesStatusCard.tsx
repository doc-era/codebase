"use client";

import { PieChart as PieChartIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useParams } from "next/navigation";
import { useDashboardChartsQuery } from "@/hooks/api/dashboard/use-dashboard-charts.query";
import { Label, Pie, PieChart } from "recharts";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

const chartConfig = {
  dates: {
    label: "Datas",
  },
  resolved: {
    label: "Resolvidas",
    color: "hsl(var(--chart-1))",
  },
  pending: {
    label: "Pendentes",
    color: "hsl(var(--chart-2))",
  },
} satisfies ChartConfig;

export function DatesStatusCard() {
  const { orgId } = useParams();

  const { data, isLoading } = useDashboardChartsQuery({
    organizationId: orgId as string,
  });

  const chartData = data?.datesResolvedVsPending
    ? [
        {
          status: "resolved",
          count: data.datesResolvedVsPending.resolved,
          fill: "var(--chart-1)",
        },
        {
          status: "pending",
          count: data.datesResolvedVsPending.pending,
          fill: "var(--chart-2)",
        },
      ]
    : [];

  const total =
    (data?.datesResolvedVsPending.resolved || 0) +
    (data?.datesResolvedVsPending.pending || 0);
  const percentage =
    total > 0
      ? Math.round(((data?.datesResolvedVsPending.resolved || 0) / total) * 100)
      : 0;

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <PieChartIcon className="h-4 w-4" />
          Status das Datas
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 pb-0">
        {isLoading && (
          <div className="h-[250px] bg-muted animate-pulse rounded-md" />
        )}

        {!isLoading && data?.datesResolvedVsPending && (
          <ChartContainer
            config={chartConfig}
            className="mx-auto aspect-square max-h-[250px]"
          >
            <PieChart>
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent hideLabel />}
              />
              <Pie
                data={chartData}
                dataKey="count"
                nameKey="status"
                innerRadius={60}
                strokeWidth={5}
              >
                <Label
                  content={({ viewBox }) => {
                    if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                      return (
                        <text
                          x={viewBox.cx}
                          y={viewBox.cy}
                          textAnchor="middle"
                          dominantBaseline="middle"
                        >
                          <tspan
                            x={viewBox.cx}
                            y={viewBox.cy}
                            className="fill-foreground text-3xl font-bold"
                          >
                            {percentage}%
                          </tspan>
                          <tspan
                            x={viewBox.cx}
                            y={(viewBox.cy || 0) + 24}
                            className="fill-muted-foreground"
                          >
                            Resolvidas
                          </tspan>
                        </text>
                      );
                    }
                  }}
                />
              </Pie>
            </PieChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
