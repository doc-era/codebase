"use client";

import { CheckCircle2, Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { WorkflowsFeatureGate } from "@/components/workflows/WorkflowsFeatureGate";
import { useDocumentWorkflowsQuery } from "@/hooks/api/workflows/approvals/use-document-workflows.query";
import { usePendingApprovalsQuery } from "@/hooks/api/workflows/approvals/use-pending-approvals.query";
import { ApprovalWorkflowCard } from "@/components/workflows/approvals/ApprovalWorkflowCard";
import { DocumentSectionProps } from "./types";
import { useOrganizationProduct } from "../../../hooks/use-product";
import { useMemo } from "react";

interface ApprovalWorkflowsSectionProps extends DocumentSectionProps {
  onInitiateApproval?: () => void;
}

export function ApprovalWorkflowsSection({
  selectedNode,
  orgId,
  onInitiateApproval,
}: ApprovalWorkflowsSectionProps) {
  const hasProduct = useOrganizationProduct(orgId);

  const hasWorkflowsProduct = useMemo(
    () => hasProduct("document-workflows"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const { data: workflowsData, isLoading: isLoadingWorkflows } =
    useDocumentWorkflowsQuery({
      orgId,
      documentId: selectedNode.id,
      enabled: selectedNode.type === "document" && hasWorkflowsProduct,
    });

  const { data: pendingApprovalsData } = usePendingApprovalsQuery({
    orgId,
    enabled: hasWorkflowsProduct,
  });

  // Create a Set of workflow IDs that user can approve
  const approvableWorkflowIds = new Set(
    pendingApprovalsData?.workflows?.map((w) => w.id) || []
  );

  if (!hasWorkflowsProduct) {
    return null;
  }

  return (
    <WorkflowsFeatureGate orgId={orgId}>
      <OrganizationPermissionGuard permission="workflows.read">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                Aprovações
              </CardTitle>
              <OrganizationPermissionGuard permission="workflows.create">
                <Button
                  onClick={onInitiateApproval}
                  size="sm"
                  variant="outline"
                  className="gap-2"
                >
                  <Plus className="h-4 w-4" />
                  Iniciar Aprovação
                </Button>
              </OrganizationPermissionGuard>
            </div>
          </CardHeader>
          <CardContent>
            {isLoadingWorkflows && (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <Skeleton key={i} className="h-20 w-full" />
                ))}
              </div>
            )}

            {!isLoadingWorkflows &&
              (!workflowsData || workflowsData.length === 0) && (
                <p className="text-sm text-muted-foreground">
                  Nenhum workflow de aprovação encontrado para este documento.
                </p>
              )}

            {!isLoadingWorkflows &&
              workflowsData &&
              workflowsData.length > 0 && (
                <div className="space-y-3">
                  {workflowsData.map((workflow) => (
                    <ApprovalWorkflowCard
                      key={workflow.id}
                      workflow={workflow}
                      orgId={orgId}
                      showApprovalActions={approvableWorkflowIds.has(
                        workflow.id
                      )}
                    />
                  ))}
                </div>
              )}
          </CardContent>
        </Card>
      </OrganizationPermissionGuard>
    </WorkflowsFeatureGate>
  );
}
