"use client";

import { useParams } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { WorkflowsFeatureGate } from "@/components/workflows/WorkflowsFeatureGate";
import { RolesManagement } from "@/components/workflows/roles/RolesManagement";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export default function WorkflowsPage() {
  const params = useParams();
  const orgId = params.orgId as string;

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
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <TabsTrigger value="policies" disabled>
                    Políticas de Aprovação
                    <span className="ml-2 text-xs opacity-70">(Em breve)</span>
                  </TabsTrigger>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Funcionalidade será disponibilizada em breve</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </TabsList>

          <TabsContent value="roles" className="space-y-4">
            <RolesManagement orgId={orgId} />
          </TabsContent>

          <TabsContent value="policies">
            <div className="text-center py-12 text-muted-foreground">
              Políticas de Aprovação estarão disponíveis em breve
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </WorkflowsFeatureGate>
  );
}
