"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WorkflowsFeatureGate } from "@/components/workflows/WorkflowsFeatureGate";
import { RolesManagement } from "@/components/workflows/roles/RolesManagement";
import { PoliciesManagement } from "@/components/workflows/policies/PoliciesManagement";
import { use } from "react";

type Props = {
  params: Promise<{ orgId: string }>;
};

export default function WorkflowsPage({ params }: Props) {
  const { orgId } = use(params);

  return (
    <WorkflowsFeatureGate orgId={orgId}>
      <div className="space-y-6">
        {/* Header */}
        <div className="relative overflow-hidden rounded-lg border bg-gradient-to-br from-card via-card to-muted/20 p-4 sm:p-6 shadow-sm">
          {/* Gradiente sutil de fundo */}
          <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 opacity-50" />
          
          <div className="relative space-y-1 sm:space-y-2">
            <h2 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight">
              <span className="bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
                Workflows de Aprovação
              </span>
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Configure cargos organizacionais e políticas de aprovação para documentos
            </p>
          </div>
        </div>

        <Tabs defaultValue="roles" className="space-y-6">
          <TabsList>
            <TabsTrigger value="roles">Cargos Organizacionais</TabsTrigger>
            <TabsTrigger value="policies">Políticas de Aprovação</TabsTrigger>
          </TabsList>

          <TabsContent value="roles" className="space-y-4">
            <RolesManagement orgId={orgId} />
          </TabsContent>

          <TabsContent value="policies" className="space-y-4">
            <PoliciesManagement orgId={orgId} />
          </TabsContent>
        </Tabs>
      </div>
    </WorkflowsFeatureGate>
  );
}
