"use client";

import React from "react";
import { useWorkflowsProductQuery } from "@/hooks/api/workflows/use-workflows-product.query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Lock, Loader2 } from "lucide-react";
import Link from "next/link";

interface WorkflowsFeatureGateProps {
  orgId: string;
  children: React.ReactNode;
  showUpgradePrompt?: boolean;
}

export const WorkflowsFeatureGate: React.FC<WorkflowsFeatureGateProps> = ({
  orgId,
  children,
  showUpgradePrompt = true,
}) => {
  const { data, isLoading, error } = useWorkflowsProductQuery({
    orgId,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-destructive">
        <CardHeader>
          <CardTitle className="text-destructive">Erro ao carregar</CardTitle>
          <CardDescription>
            Não foi possível verificar o status do produto Workflows de
            Aprovação.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (!data?.isActive) {
    if (!showUpgradePrompt) {
      return null;
    }

    return (
      <Card className="border-muted">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-muted-foreground" />
            <CardTitle>Workflows de Aprovação</CardTitle>
          </div>
          <CardDescription>
            Este recurso não está disponível no seu plano atual.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Os Workflows de Aprovação permitem criar fluxos personalizados de
            aprovação para documentos com base em cargos organizacionais.
            Configure políticas sequenciais com aprovadores, prazos (SLA) e
            acompanhe todo o histórico.
          </p>
          <Button asChild>
            <Link href={`/dashboard/${orgId}/settings/subscription`}>
              Fazer upgrade do plano
            </Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return <>{children}</>;
};
