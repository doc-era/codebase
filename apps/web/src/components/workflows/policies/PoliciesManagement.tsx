"use client";

import { useListApprovalPoliciesQuery } from "@/hooks/api/workflows/policies/use-list-approval-policies.query";
import { CreatePolicyDialog } from "./CreatePolicyDialog";
import { PolicyCard } from "./PolicyCard";
import { PoliciesEmptyState } from "./PoliciesEmptyState";
import { Skeleton } from "@/components/ui/skeleton";

interface PoliciesManagementProps {
  orgId: string;
}

export function PoliciesManagement({ orgId }: PoliciesManagementProps) {
  const { data, isLoading } = useListApprovalPoliciesQuery({
    orgId,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid gap-4 @container">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      </div>
    );
  }

  const policies = data?.policies || [];

  return (
    <div className="space-y-6 @container">
      <div className="flex flex-col gap-3 @[600px]:flex-row @[600px]:items-center @[600px]:justify-between">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold">Políticas de Aprovação</h3>
          <p className="text-sm text-muted-foreground">
            Configure fluxos de aprovação para documentos
          </p>
        </div>
        <CreatePolicyDialog organizationId={orgId} />
      </div>

      {policies.length > 0 ? (
        <div className="grid gap-4 @container @[800px]:grid-cols-2">
          {policies.map((policy) => (
            <PolicyCard key={policy.id} policy={policy} orgId={orgId} />
          ))}
        </div>
      ) : (
        <PoliciesEmptyState />
      )}
    </div>
  );
}
