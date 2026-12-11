"use client";

import { useTranslations } from "next-intl";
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
  const t = useTranslations();
  const { data, isLoading, isError, refetch, isRefetching } = useListApprovalPoliciesQuery({
    orgId,
  });

  const policies = data?.policies || [];

  return (
    <Panel aria-label={t("workflows.policies.management.title")}>
      <PanelHeader
        title={t("workflows.policies.management.title")}
        description={t("workflows.policies.management.description")}
        actions={
          <CreatePolicyDialog
            organizationId={orgId}
            trigger={
              <Button size="sm">
                <Plus strokeWidth={1.75} aria-hidden="true" />
                {t("workflows.policies.management.create")}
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
        <PanelError title={t("workflows.policies.management.loadError")} onRetry={refetch} retrying={isRefetching} />
      ) : policies.length > 0 ? (
        <ul className="m-0 list-none p-0">
          {policies.map((policy) => (
            <PolicyCard key={policy.id} policy={policy} orgId={orgId} />
          ))}
        </ul>
      ) : (
        <PoliciesEmptyState />
      )}
    </Panel>
  );
}
