"use client";

import { SecurityDashboard } from "@/components/audit/SecurityDashboard";
import { SecurityAlertsTable } from "@/components/audit/SecurityAlertsTable";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { use } from "react";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default function SecurityPage({ params }: Props) {
  const { orgId } = use(params);

  return (
    <div className="space-y-6 @container min-w-0 overflow-x-hidden p-4 @[600px]:p-6">
      {/* Header */}
      <div className="relative overflow-hidden rounded-lg border bg-gradient-to-br from-card via-card to-muted/20 p-4 sm:p-6 shadow-sm">
        {/* Gradiente sutil de fundo */}
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 opacity-50" />
        
        <div className="relative space-y-1 sm:space-y-2">
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight">
            <span className="bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
              Dashboard de Segurança
            </span>
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
            Monitor de segurança com alertas automáticos e métricas de atividade
          </p>
        </div>
      </div>

      <SecurityDashboard orgId={orgId} />

      <Separator className="my-6 sm:my-8" />

      <Card variant="elevated">
        <CardHeader>
          <CardTitle className="text-lg sm:text-xl">Alertas de Segurança</CardTitle>
          <CardDescription>
            Alertas detectados automaticamente baseados em padrões suspeitos de
            atividade
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SecurityAlertsTable orgId={orgId} />
        </CardContent>
      </Card>
    </div>
  );
}
