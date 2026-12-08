"use client";

import { use, useState } from "react";
import { cn } from "@/lib/utils";
import { WorkflowsFeatureGate } from "@/components/workflows/WorkflowsFeatureGate";
import { RolesManagement } from "@/components/workflows/roles/RolesManagement";
import { PoliciesManagement } from "@/components/workflows/policies/PoliciesManagement";
import { SettingsHeader } from "@/components/settings/SettingsSection";

type Props = {
  params: Promise<{ orgId: string }>;
};

const TABS = [
  { id: "policies", label: "Fluxos" },
  { id: "roles", label: "Cargos" },
] as const;

export default function WorkflowsPage({ params }: Props) {
  const { orgId } = use(params);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("policies");

  return (
    <WorkflowsFeatureGate orgId={orgId}>
      <div className="flex flex-col gap-5">
        <SettingsHeader
          title="Fluxos de aprovação"
          description="Quem precisa aprovar um documento antes de ele valer. Cada fluxo tem etapas em ordem, e cada etapa é aprovada por um cargo."
        />

        <div role="tablist" aria-label="Fluxos de aprovação" className="flex gap-6 border-b border-de-border font-de-sans">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`wf-tab-${t.id}`}
              aria-selected={tab === t.id}
              aria-controls={`wf-panel-${t.id}`}
              onClick={() => setTab(t.id)}
              className={cn(
                "relative pt-2.5 pb-3 text-sm font-medium text-de-ink-muted hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring",
                tab === t.id && "text-de-ink after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-t-sm after:bg-de-brand"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Policy and role managers keep their editors and dialogs; .de-legacy-cards
            restyles their cards as Doc Era panels. */}
        <div role="tabpanel" id={`wf-panel-${tab}`} aria-labelledby={`wf-tab-${tab}`} className="de-legacy-cards min-w-0">
          {tab === "policies" ? <PoliciesManagement orgId={orgId} /> : <RolesManagement orgId={orgId} />}
        </div>
      </div>
    </WorkflowsFeatureGate>
  );
}
