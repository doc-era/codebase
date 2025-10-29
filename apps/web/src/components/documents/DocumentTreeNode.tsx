"use client";

import { useRef, useEffect, useState } from "react";
import {
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
  FileText,
} from "lucide-react";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { TreeNode } from "@/types/document";
import { cn } from "@/lib/utils";
import { useParams } from "next/navigation";
import { WorkflowsFeatureGate } from "../workflows/WorkflowsFeatureGate";
import { useDocumentWorkflowsQuery } from "@/hooks/api/workflows/approvals/use-document-workflows.query";
import { ApprovalStatusBadge } from "../workflows/approvals/ApprovalStatusBadge";

interface DocumentTreeNodeProps {
  node: TreeNode;
  level: number;
  selectedId?: string;
  onSelect: (id: string, type: "folder" | "document") => void;
  expandedIds: string[];
  onExpandedChange: (ids: string[]) => void;
  overId: string | null;
}

export function DocumentTreeNode({
  node,
  level,
  selectedId,
  onSelect,
  expandedIds,
  onExpandedChange,
  overId,
}: DocumentTreeNodeProps) {
  const { orgId } = useParams();
  const selectedItemRef = useRef<HTMLDivElement>(null);
  const [autoExpandTimer, setAutoExpandTimer] = useState<NodeJS.Timeout | null>(
    null
  );
  const isSelected = selectedId === node.id;
  const isExpanded = expandedIds.includes(node.id);
  const hasChildren =
    node.type === "folder" && node.children && node.children.length > 0;

  // Fetch workflow status for documents
  const { data: workflowsData } = useDocumentWorkflowsQuery({
    orgId: orgId as string,
    documentId: node.id,
    enabled: node.type === "document",
  });

  // Get the most recent active workflow
  const activeWorkflow =
    workflowsData?.find(
      (w) => w.status === "pending" || w.status === "in_progress"
    ) || workflowsData?.[0];

  // Setup draggable
  const {
    attributes,
    listeners,
    setNodeRef: setDragRef,
    isDragging,
  } = useDraggable({
    id: node.id,
    data: {
      type: node.type,
      id: node.id,
      name: node.name,
    },
  });

  // Setup droppable (apenas para pastas)
  const { setNodeRef: setDropRef } = useDroppable({
    id: node.id,
    disabled: node.type !== "folder",
  });

  const isOverThis = overId === node.id;

  // Scroll automático até o item selecionado
  useEffect(() => {
    if (isSelected && selectedItemRef.current) {
      selectedItemRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [isSelected]);

  // Auto-expand quando hover por 2 segundos
  useEffect(() => {
    if (isOverThis && node.type === "folder" && hasChildren && !isExpanded) {
      const timer = setTimeout(() => {
        onExpandedChange([...expandedIds, node.id]);
      }, 1000);
      setAutoExpandTimer(timer);
      return () => clearTimeout(timer);
    } else if (autoExpandTimer) {
      clearTimeout(autoExpandTimer);
      setAutoExpandTimer(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOverThis, node.type, hasChildren, isExpanded, node.id]);

  const handleClick = () => {
    onSelect(node.id, node.type);
    if (node.type === "folder" && hasChildren) {
      toggleExpand();
    }
  };

  const toggleExpand = () => {
    if (isExpanded) {
      // Collapse: remove this node from expandedIds
      onExpandedChange(expandedIds.filter((id) => id !== node.id));
    } else {
      // Expand: add this node to expandedIds
      onExpandedChange([...expandedIds, node.id]);
    }
  };

  const handleChevronClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleExpand();
  };

  // Merge refs para draggable e droppable
  const mergeRefs = (el: HTMLDivElement | null) => {
    setDragRef(el);
    if (node.type === "folder") {
      setDropRef(el);
    }
    if (isSelected && selectedItemRef) {
      selectedItemRef.current = el;
    }
  };

  return (
    <>
      <div
        ref={mergeRefs}
        {...attributes}
        {...listeners}
        className={cn(
          "flex items-center gap-1 py-1 px-2 cursor-pointer hover:bg-primary/10 transition-colors group rounded-sm",
          isSelected && "bg-accent text-accent-foreground",
          isDragging && "opacity-50",
          isOverThis &&
            node.type === "folder" &&
            "bg-primary/20 ring-2 ring-primary"
        )}
        style={{ paddingLeft: `${level * 16 + 8}px` }}
        onClick={handleClick}
      >
        {/* Chevron for folders with children */}
        <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
          {node.type === "folder" && hasChildren && (
            <button
              onClick={handleChevronClick}
              className="hover:bg-muted rounded p-0.5"
            >
              {isExpanded ? (
                <ChevronDown className="h-3 w-3" />
              ) : (
                <ChevronRight className="h-3 w-3" />
              )}
            </button>
          )}
        </div>

        {/* Icon */}
        <div className="flex-shrink-0">
          {node.type === "folder" ? (
            isExpanded ? (
              <FolderOpen className="h-4 w-4 text-blue-500" />
            ) : (
              <Folder className="h-4 w-4 text-blue-500" />
            )
          ) : (
            <FileText className="h-4 w-4 text-green-500" />
          )}
        </div>

        {/* Name */}
        <span className="text-sm truncate flex-1 min-w-0">{node.name}</span>

        {/* Approval Status Badge - only for documents */}
        {node.type === "document" && activeWorkflow && (
          <WorkflowsFeatureGate orgId={orgId as string}>
            <div className="flex-shrink-0">
              <ApprovalStatusBadge status={activeWorkflow.status} size="sm" />
            </div>
          </WorkflowsFeatureGate>
        )}
      </div>

      {/* Render children if expanded */}
      {node.type === "folder" && isExpanded && node.children && (
        <div>
          {node.children.map((child) => (
            <DocumentTreeNode
              key={child.id}
              node={child}
              level={level + 1}
              selectedId={selectedId}
              onSelect={onSelect}
              expandedIds={expandedIds}
              onExpandedChange={onExpandedChange}
              overId={overId}
            />
          ))}
        </div>
      )}
    </>
  );
}
