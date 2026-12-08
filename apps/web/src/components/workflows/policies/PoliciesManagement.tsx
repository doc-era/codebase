"use client";

import { useListApprovalPoliciesQuery } from "@/hooks/api/workflows/policies/use-list-approval-policies.query";
import { CreatePolicyDialog } from "./CreatePolicyDialog";
import { PolicyCard } from "./PolicyCard";
import { PoliciesEmptyState } from "./PoliciesEmptyState";
import { Plus } from "lucide-react";
import { Button, Panel, PanelError, PanelHeader, SkeletonLine } from "@/components/de";

interface PoliciesManagementProps {
  orgId: string;
}

export function PoliciesManagement({ orgId }: PoliciesManagementProps) {
  const { data, isLoading, isError, refetch, isRefetching } = useListApprovalPoliciesQuery({
    orgId,
  });

  const policies = data?.policies || [];

  return (
    <Panel aria-label="Fluxos de aprovação">
      <PanelHeader
        title="Fluxos de aprovação"
        description="Quem precisa aprovar um documento antes de ele valer. Cada etapa é aprovada por um cargo."
        actions={
          <CreatePolicyDialog
            organizationId={orgId}
            trigger={
              <Button size="sm">
                <Plus strokeWidth={1.75} aria-hidden="true" />
                Novo fluxo
              </Button>
            }
          />
        }
      />
      {isLoading ? (
        <div className="flex flex-col gap-3 p-4" aria-busy="true">
          <SkeletonLine className="h-16 w-full" />
          <SkeletonLine className="h-16 w-full" />
        </div>
      ) : isError && !data ? (
        <PanelError title="Não foi possível carregar as políticas" onRetry={refetch} retrying={isRefetching} />
      ) : policies.length > 0 ? (
        // .de-legacy-cards restyles the item cards until they are rebuilt
        <div className="de-legacy-cards @container p-4">
          <div className="grid gap-4 @[800px]:grid-cols-2">
            {policies.map((policy) => (
              <PolicyCard key={policy.id} policy={policy} orgId={orgId} />
            ))}
          </div>
        </div>
      ) : (
        <PoliciesEmptyState />
      )}
    </Panel>
  );
}
