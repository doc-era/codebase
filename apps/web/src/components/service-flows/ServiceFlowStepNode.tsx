"use client";

import { memo } from "react";
import { Handle, Position, NodeProps } from "@xyflow/react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Settings, Trash2 } from "lucide-react";

export type StepNodeData = {
  label: string;
  description?: string | null;
  stepId: string;
  documents?: Array<{
    id: string;
    name: string;
    isRequired: boolean;
  }>;
  onConfigure?: (stepId: string) => void;
  onDelete?: (stepId: string) => void;
};

export const ServiceFlowStepNode = memo((props: NodeProps) => {
  const { data, selected } = props;
  const nodeData = data as StepNodeData;

  return (
    <Card
      className={`min-w-[200px] ${selected ? "ring-2 ring-primary" : ""} !p-0`}
    >
      <CardContent>
        <div>
          <div className="flex justify-end gap-1">
            {nodeData.onConfigure && (
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 shrink-0"
                onClick={(e) => {
                  e.stopPropagation();
                  nodeData.onConfigure?.(nodeData.stepId);
                }}
              >
                <Settings className="h-3 w-3" />
              </Button>
            )}
            {nodeData.onDelete && (
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 shrink-0 text-destructive hover:text-destructive"
                onClick={(e) => {
                  e.stopPropagation();
                  nodeData.onDelete?.(nodeData.stepId);
                }}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Handle de entrada (target) - lado esquerdo */}
            <div className="flex flex-col items-center gap-1 -ml-2">
              <Handle
                type="target"
                position={Position.Left}
                className="!w-3 !h-3 !bg-blue-500 !border-2 !border-white"
              />
            </div>

            {/* Conteúdo do card */}
            <div className="flex-1 flex flex-col">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm">{nodeData.label}</div>
                  {nodeData.description && (
                    <div className="text-xs text-muted-foreground mt-1 line-clamp-2">
                      {nodeData.description}
                    </div>
                  )}

                  {nodeData.documents && (
                    <div className="mt-2 space-y-0.5">
                      <p className="text-sm text-muted-foreground">
                        {nodeData.documents.length > 0
                          ? "Documentos: "
                          : "Nenhum documento exigido"}
                      </p>
                      {nodeData.documents.map((doc) => (
                        <div
                          key={doc.id}
                          className="text-xs text-muted-foreground"
                        >
                          {doc.name}
                          {doc.isRequired && (
                            <span className="text-destructive ml-1">*</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Handle de saída (source) - lado direito */}
            <div className="flex flex-col items-center gap-1 -mr-2">
              <Handle
                type="source"
                position={Position.Right}
                className="!w-3 !h-3 !bg-green-500 !border-2 !border-white"
              />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
});

ServiceFlowStepNode.displayName = "ServiceFlowStepNode";
