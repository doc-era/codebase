"use client";

import { ChevronDown, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, InlineError, SectionAction } from "@/components/de";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { WorkflowsFeatureGate } from "@/components/workflows/WorkflowsFeatureGate";
import { ApprovalWorkflowCard } from "@/components/workflows/approvals/ApprovalWorkflowCard";
import { ApprovalWorkflow } from "@/types/approval-workflows";
import { cn } from "@/lib/utils";

/** The approvals block under one version: a toggle, then its workflows. */
export function VersionApprovals({
  orgId,
  versionId,
  workflows,
  approvableWorkflowIds,
  expanded,
  onToggle,
  failed,
  retrying,
  onRetry,
  onInitiateApproval,
}: {
  orgId: string;
  versionId: string;
  workflows: ApprovalWorkflow[];
  approvableWorkflowIds: Set<string>;
  expanded: boolean;
  onToggle: () => void;
  failed: boolean;
  retrying: boolean;
  onRetry: () => void;
  onInitiateApproval?: (versionId: string) => void;
}) {
  const t = useTranslations();
  const contentId = `version-approvals-${versionId}`;

  return (
    <WorkflowsFeatureGate orgId={orgId}>
      <OrganizationPermissionGuard permission="workflows.read">
        <div className="mt-3 flex flex-col gap-2 border-t border-de-border pt-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={contentId}
              onClick={onToggle}
              className="inline-flex items-center gap-1.5 rounded-de-xs text-[13px] font-medium text-de-ink hover:text-de-brand-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring"
            >
              <ChevronDown
                className={cn("size-3.5 text-de-ink-muted transition-transform duration-200", !expanded && "-rotate-90")}
                strokeWidth={2}
                aria-hidden="true"
              />
              {t("workflows.approvals.version.title")}
              {workflows.length > 0 && (
                <span className="font-de-mono text-xs text-de-ink-subtle">{workflows.length}</span>
              )}
            </button>
            <OrganizationPermissionGuard permission="workflows.create">
              <SectionAction onClick={() => onInitiateApproval?.(versionId)}>
                <Plus strokeWidth={2} aria-hidden="true" />
                {t("workflows.approvals.version.start")}
              </SectionAction>
            </OrganizationPermissionGuard>
          </div>

          {expanded && (
            <div id={contentId} className="flex flex-col gap-2">
              {failed ? (
                <InlineError onRetry={onRetry} retrying={retrying}>
                  {t("workflows.approvals.version.loadFailed")}
                </InlineError>
              ) : workflows.length === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-de-md bg-de-surface-sunken px-3 py-2.5 text-[13px] text-de-ink-muted">
                  <span>{t("workflows.approvals.version.empty")}</span>
                  <OrganizationPermissionGuard permission="workflows.create">
                    <Button size="sm" onClick={() => onInitiateApproval?.(versionId)}>
                      <Plus strokeWidth={2} aria-hidden="true" />
                      {t("workflows.approvals.version.startApproval")}
                    </Button>
                  </OrganizationPermissionGuard>
                </div>
              ) : (
                workflows.map((workflow) => (
                  <ApprovalWorkflowCard
                    key={workflow.id}
                    workflow={workflow}
                    orgId={orgId}
                    showApprovalActions={approvableWorkflowIds.has(workflow.id)}
                  />
                ))
              )}
            </div>
          )}
        </div>
      </OrganizationPermissionGuard>
    </WorkflowsFeatureGate>
  );
}
