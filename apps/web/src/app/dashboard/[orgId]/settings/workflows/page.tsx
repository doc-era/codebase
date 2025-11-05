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
        <div>
          <h2 className="text-2xl font-bold">Workflows de Aprovação</h2>
          <p className="text-muted-foreground">
            Configure cargos organizacionais e políticas de aprovação para
            documentos
          </p>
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
