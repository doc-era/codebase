"use client";

import { memo } from "react";
import { useTranslations } from "next-intl";
import { Handle, Position, NodeProps } from "@xyflow/react";
import { cn } from "@/lib/utils";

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
};

const handleClass = "!size-3 !border-2 !border-de-surface !bg-de-border-strong";

export const ServiceFlowStepNode = memo((props: NodeProps) => {
  const t = useTranslations();
  const { data, selected } = props;
  const nodeData = data as StepNodeData;
  const documents = nodeData.documents ?? [];
  const required = documents.filter((d) => d.isRequired).length;
  const summary =
    documents.length === 0
      ? t("customers.serviceFlows.node.noDocuments")
      : t("customers.serviceFlows.node.summary", { docs: documents.length, required });

  return (
    <div
      className={cn(
        "w-[220px] rounded-de-lg border bg-de-surface px-3.5 py-3 font-de-sans text-de-ink",
        selected ? "border-de-brand bg-de-brand-soft ring-1 ring-de-brand" : "border-de-border-strong"
      )}
    >
      <Handle type="target" position={Position.Left} className={handleClass} />
      {/* Selecting the node opens the side panel; the button makes that work from the keyboard */}
      <button
        type="button"
        onClick={() => nodeData.onConfigure?.(nodeData.stepId)}
        className="block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring"
      >
        <span className="block text-sm font-semibold">{nodeData.label}</span>
        <span className="block text-xs text-de-ink-muted">{summary}</span>
      </button>
      <Handle type="source" position={Position.Right} className={handleClass} />
    </div>
  );
});

ServiceFlowStepNode.displayName = "ServiceFlowStepNode";
