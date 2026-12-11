"use client";

import { useCallback, useMemo, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import {
  ReactFlow,
  Background,
  Controls,
  Node,
  Edge,
  addEdge,
  useNodesState,
  useEdgesState,
  Connection,
  NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ServiceFlowStep } from "@/hooks/api/service-flows/use-service-flow.query";
import { ServiceFlowStepNode } from "./ServiceFlowStepNode";
import { ServiceFlowStepDocumentsPanel } from "./ServiceFlowStepDocumentsPanel";
import { buttonClass, Panel, PanelEmpty } from "@/components/de";
import { dialogClass, dialogTitleClass } from "@/components/customers/ui";
import { MousePointerClick } from "lucide-react";
import { useCreateServiceFlowStepDependencyGenericMutation } from "@/hooks/api/service-flows/use-create-service-flow-step-dependency-generic.mutation";
import { useDeleteServiceFlowStepDependencyGenericMutation } from "@/hooks/api/service-flows/use-delete-service-flow-step-dependency-generic.mutation";
import { useDeleteServiceFlowStepMutation } from "@/hooks/api/service-flows/use-delete-service-flow-step.mutation";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

type Props = {
  organizationId: string;
  serviceFlowId: string;
  initialSteps: ServiceFlowStep[];
};

type StepNodeData = {
  label: string;
  description?: string | null;
  stepId: string;
  documents?: Array<{
    id: string;
    name: string;
    isRequired: boolean;
  }>;
  onConfigure?: (stepId: string) => void;
};

const nodeTypes = {
  step: ServiceFlowStepNode,
} satisfies NodeTypes;

export function ServiceFlowVisualEditor({
  organizationId,
  serviceFlowId,
  initialSteps,
}: Props) {
  const t = useTranslations();
  const [selectedStepId, setSelectedStepId] = useState<string | null>(null);
  const [stepToDelete, setStepToDelete] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const createDependencyMutation =
    useCreateServiceFlowStepDependencyGenericMutation({
      organizationId,
      serviceFlowId,
    });

  const deleteDependencyMutation =
    useDeleteServiceFlowStepDependencyGenericMutation({
      organizationId,
      serviceFlowId,
    });

  const deleteStepMutation = useDeleteServiceFlowStepMutation({
    organizationId,
    serviceFlowId,
  });

  const handleConfigureStep = useCallback((stepId: string) => {
    setSelectedStepId(stepId);
  }, []);

  const handleDeleteStep = useCallback(
    (stepId: string) => {
      const step = initialSteps.find((s) => s.id === stepId);
      if (step) {
        setStepToDelete({ id: step.id, name: step.name });
      }
    },
    [initialSteps]
  );

  const handleConfirmDeleteStep = useCallback(() => {
    if (!stepToDelete) return;

    deleteStepMutation.mutate(stepToDelete.id, {
      onSuccess: () => {
        setStepToDelete(null);
      },
    });
  }, [stepToDelete, deleteStepMutation]);

  // Convert steps to nodes
  const initialNodes: Node<StepNodeData>[] = useMemo(() => {
    return initialSteps.map((step, index) => ({
      id: step.id,
      type: "step",
      position: { x: index * 350, y: 100 },
      data: {
        label: step.name,
        description: step.description,
        stepId: step.id,
        documents: step.documents,
        onConfigure: handleConfigureStep,
      },
    }));
  }, [initialSteps, handleConfigureStep]);

  // Convert dependencies to edges
  const initialEdges: Edge<{ dependencyId: string; stepId: string }>[] =
    useMemo(() => {
      const edges: Edge<{ dependencyId: string; stepId: string }>[] = [];
      initialSteps.forEach((step) => {
        step.dependencies.forEach((dep) => {
          edges.push({
            id: `e${dep.dependsOnStepId}-${step.id}`,
            source: dep.dependsOnStepId,
            target: step.id,
            type: "smoothstep",
            animated: true,
            data: {
              dependencyId: dep.id,
              stepId: step.id,
            },
          });
        });
      });
      return edges;
    }, [initialSteps]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  // Sync nodes when initialSteps change, preserving positions of existing nodes
  useEffect(() => {
    setNodes((currentNodes) => {
      const nodeMap = new Map(currentNodes.map((n) => [n.id, n]));
      return initialNodes.map((newNode) => {
        const existingNode = nodeMap.get(newNode.id);
        // Preserve position if node already exists, otherwise use initial position
        return existingNode
          ? { ...newNode, position: existingNode.position }
          : newNode;
      });
    });
  }, [initialNodes, setNodes]);

  // Sync edges when initialSteps change
  useEffect(() => {
    setEdges(initialEdges);
  }, [initialEdges, setEdges]);

  // Handle edge deletion
  const onEdgesDelete = useCallback(
    (deletedEdges: Edge<{ dependencyId: string; stepId: string }>[]) => {
      deletedEdges.forEach((edge) => {
        const edgeData = edge.data as
          | { dependencyId: string; stepId: string }
          | undefined;
        if (edgeData?.dependencyId && edgeData?.stepId) {
          deleteDependencyMutation.mutate(
            {
              stepId: edgeData.stepId,
              dependencyId: edgeData.dependencyId,
            },
            {
              onError: () => {
                // Revert visual deletion on error
                setEdges((eds) => [
                  ...eds,
                  edge as Edge<{ dependencyId: string; stepId: string }>,
                ]);
              },
            }
          );
        }
      });
    },
    [deleteDependencyMutation, setEdges]
  );

  const onConnect = useCallback(
    (params: Connection) => {
      if (!params.source || !params.target) {
        return;
      }

      const edgeId = `e${params.source}-${params.target}`;

      // Add edge visually
      setEdges((eds) => addEdge(params, eds));

      // Create dependency in backend
      // target depends on source (target step depends on source step)
      createDependencyMutation.mutate(
        {
          stepId: params.target,
          dependsOnStepId: params.source,
        },
        {
          onError: () => {
            // Revert visual edge on error
            setEdges((eds) => eds.filter((e) => e.id !== edgeId));
          },
        }
      );
    },
    [setEdges, createDependencyMutation]
  );

  const selectedStep = initialSteps.find((s) => s.id === selectedStepId);

  return (
    <>
      <div className="flex flex-wrap items-stretch gap-4">
        <Panel aria-label={t("customers.serviceFlows.editor.stepsAria")} className="h-[600px] min-w-0 flex-[999_1_560px]">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onEdgesDelete={onEdgesDelete}
            onNodeClick={(_, node) => setSelectedStepId(node.id)}
            nodeTypes={nodeTypes}
            fitView
            fitViewOptions={{ maxZoom: 1 }}
          >
            <Background />
            <Controls />
          </ReactFlow>
        </Panel>

        <Panel aria-label={t("customers.serviceFlows.editor.selectedAria")} className="flex min-w-0 flex-[1_1_340px] flex-col lg:max-w-[400px]">
          {selectedStep ? (
            <ServiceFlowStepDocumentsPanel
              key={selectedStep.id}
              organizationId={organizationId}
              serviceFlowId={serviceFlowId}
              stepId={selectedStep.id}
              stepName={selectedStep.name}
              stepDescription={selectedStep.description}
              onDeleteStep={() => handleDeleteStep(selectedStep.id)}
            />
          ) : (
            <PanelEmpty icon={<MousePointerClick strokeWidth={1.75} />} title={t("customers.serviceFlows.editor.selectTitle")}>
              {t("customers.serviceFlows.editor.selectHint")}
            </PanelEmpty>
          )}
        </Panel>
      </div>

      {/* Delete Step Confirmation Dialog */}
      <AlertDialog open={!!stepToDelete} onOpenChange={(open) => !open && setStepToDelete(null)}>
        <AlertDialogContent className={dialogClass}>
          <AlertDialogHeader>
            <AlertDialogTitle className={dialogTitleClass}>{t("customers.serviceFlows.editor.deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("customers.serviceFlows.editor.deleteDescription", { name: stepToDelete?.name ?? "" })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteStepMutation.isPending}>{t("customers.serviceFlows.editor.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDeleteStep}
              disabled={deleteStepMutation.isPending}
              className={buttonClass({ variant: "danger" })}
            >
              {deleteStepMutation.isPending ? t("customers.serviceFlows.editor.deleting") : t("customers.serviceFlows.editor.delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
