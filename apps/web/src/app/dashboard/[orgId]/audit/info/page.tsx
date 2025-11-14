"use client";

import { use } from "react";
import { AuditLogsTable } from "@/components/audit/AuditLogsTable";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default function AuditInfoPage({ params }: Props) {
  const { orgId } = use(params);

  return (
    <div className="space-y-6 @container min-w-0 overflow-x-hidden p-4 @[600px]:p-6">
      <div>
        <h1 className="text-2xl @[600px]:text-3xl font-bold">
          Logs de Auditoria
        </h1>
        <p className="text-sm @[600px]:text-base text-muted-foreground mt-1">
          Visualize e analise todas as ações realizadas na organização
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Histórico de Atividades</CardTitle>
          <CardDescription>
            Registro completo de todas as ações com rastreamento de IP,
            localização e metadados
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AuditLogsTable orgId={orgId} />
        </CardContent>
      </Card>
    </div>
  );
}
