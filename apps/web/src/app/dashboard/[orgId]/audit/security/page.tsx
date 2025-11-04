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
      <div>
        <h1 className="text-2xl @[600px]:text-3xl font-bold">
          Dashboard de Segurança
        </h1>
        <p className="text-sm @[600px]:text-base text-muted-foreground mt-1">
          Monitor de segurança com alertas automáticos e métricas de atividade
        </p>
      </div>

      <SecurityDashboard orgId={orgId} />

      <Separator className="my-8" />

      <Card>
        <CardHeader>
          <CardTitle>Alertas de Segurança</CardTitle>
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
