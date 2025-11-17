"use client";

import { LucideIcon } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  icon: LucideIcon;
  title: string;
  value: string | number;
  subtitle?: string;
  alert?: boolean;
  trend?: { value: number; isPositive: boolean };
}

export function StatCard({
  icon: Icon,
  title,
  value,
  subtitle,
  alert,
  trend,
}: StatCardProps) {
  return (
    <Card
      variant="elevated"
      className={cn(
        "group relative overflow-hidden transition-all duration-300",
        "hover:shadow-lg hover:-translate-y-0.5",
        "md:hover:shadow-xl",
        alert && "border-destructive/50 bg-destructive/5"
      )}
    >
      {/* Gradiente sutil de fundo */}
      <div
        className={cn(
          "absolute inset-0 bg-gradient-to-br opacity-0 transition-opacity duration-300",
          "group-hover:opacity-100",
          alert
            ? "from-destructive/5 to-destructive/10"
            : "from-primary/5 via-transparent to-primary/5"
        )}
      />
      
      <CardHeader className="relative flex flex-row items-center justify-between space-y-0 pb-2 sm:pb-3">
        <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">
          {title}
        </CardTitle>
        <div
          className={cn(
            "rounded-lg p-1.5 sm:p-2 transition-all duration-300",
            "bg-muted/50 group-hover:bg-muted",
            alert && "bg-destructive/10 group-hover:bg-destructive/20"
          )}
        >
          <Icon
            className={cn(
              "h-3.5 w-3.5 sm:h-4 sm:w-4 transition-colors duration-300",
              alert
                ? "text-destructive"
                : "text-muted-foreground group-hover:text-primary"
            )}
          />
        </div>
      </CardHeader>
      
      <CardContent className="relative space-y-1 sm:space-y-2">
        <div
          className={cn(
            "text-xl sm:text-2xl md:text-3xl font-bold tracking-tight",
            alert && "text-destructive"
          )}
        >
          {value}
        </div>
        
        {subtitle && (
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {subtitle}
          </p>
        )}
        
        {trend && (
          <div className="flex items-center gap-1 pt-1">
            <span
              className={cn(
                "text-xs sm:text-sm font-medium",
                trend.isPositive
                  ? "text-green-600 dark:text-green-500"
                  : "text-red-600 dark:text-red-500"
              )}
            >
              {trend.isPositive ? "↑" : "↓"} {Math.abs(trend.value)}%
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
