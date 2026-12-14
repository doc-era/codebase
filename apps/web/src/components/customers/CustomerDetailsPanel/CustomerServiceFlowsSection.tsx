"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Briefcase } from "lucide-react";
import {
  Button,
  InlineError,
  Meter,
  Panel,
  PanelEmpty,
  PanelError,
  PanelHeader,
  SkeletonLine,
} from "@/components/de";
import { useCustomerServiceFlowsListQuery } from "@/hooks/api/customer-service-flows/use-customer-service-flows-list.query";
import { useCustomerServiceFlowQuery } from "@/hooks/api/customer-service-flows/use-customer-service-flow.query";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { CreateCustomerServiceFlowDialog } from "../CreateCustomerServiceFlowDialog";
import { CustomerServiceFlowTimeline } from "../CustomerServiceFlowTimeline";
import { CustomerServiceFlowFinancialEntriesSection } from "../CustomerServiceFlowFinancialEntriesSection";
import { BaseSectionProps } from "./types";

interface CustomerServiceFlowsSectionProps extends BaseSectionProps {
  orgId: string;
}

export function CustomerServiceFlowsSection({
  customer,
  orgId,
}: CustomerServiceFlowsSectionProps) {
  const t = useTranslations();
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [expandedFlowId, setExpandedFlowId] = useState<string | null>(null);

  const { data: flowsData, isLoading, isError, refetch, isRefetching } = useCustomerServiceFlowsListQuery(
    orgId,
    customer.id,
    { limit: 100 }
  );

  const flows = flowsData?.data || [];

  return (
    <>
      <Panel aria-label={t("customers.customerFlows.section.title")}>
        <PanelHeader
          title={t("customers.customerFlows.section.title")}
          actions={
            <OrganizationPermissionGuard permission="customers.read">
              <Button size="sm" onClick={() => setLinkDialogOpen(true)}>
                {t("customers.customerFlows.section.hire")}
              </Button>
            </OrganizationPermissionGuard>
          }
        />
        {isLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true">
            <SkeletonLine className="h-14 w-full" />
            <SkeletonLine className="h-14 w-full" />
          </div>
        ) : isError ? (
          <PanelError
            title={t("customers.customerFlows.section.loadError")}
            onRetry={refetch}
            retrying={isRefetching}
            className="py-6"
          />
        ) : flows.length === 0 ? (
          <PanelEmpty icon={<Briefcase strokeWidth={1.75} />} title={t("customers.customerFlows.section.emptyTitle")}>
            {t("customers.customerFlows.section.emptyHint")}
          </PanelEmpty>
        ) : (
          <ul className="m-0 list-none p-0">
            {flows.map((flow) => (
              <ServiceFlowItem
                key={flow.id}
                flow={flow}
                orgId={orgId}
                customerId={customer.id}
                isExpanded={expandedFlowId === flow.id}
                onToggleExpand={() => setExpandedFlowId(expandedFlowId === flow.id ? null : flow.id)}
              />
            ))}
          </ul>
        )}
      </Panel>

      <CreateCustomerServiceFlowDialog
        open={linkDialogOpen}
        onOpenChange={setLinkDialogOpen}
        organizationId={orgId}
        customerId={customer.id}
      />
    </>
  );
}

function ServiceFlowItem({
  flow,
  orgId,
  customerId,
  isExpanded,
  onToggleExpand,
}: {
  flow: {
    id: string;
    name: string;
    serviceFlow: { name: string; description: string | null };
    currentStep: { name: string } | null;
  };
  orgId: string;
  customerId: string;
  isExpanded: boolean;
  onToggleExpand: () => void;
}) {
  const t = useTranslations();
  const { data: flowDetail, isLoading, isError, refetch, isRefetching } = useCustomerServiceFlowQuery(
    orgId,
    customerId,
    flow.id
  );
  const steps = flowDetail?.serviceFlow.steps ?? [];
  const done = steps.filter((s) => s.status === "completed").length;

  return (
    <li className="border-t border-de-border first:border-t-0">
      <div className="flex flex-wrap items-center gap-3 px-6 py-4">
        <div className="min-w-0 flex-[1_1_240px]">
          <h3 className="m-0 font-de-display text-[15px] leading-[22px] font-semibold">{flow.name}</h3>
          <p className="m-0 text-[13px] text-de-ink-muted">
            {flow.currentStep ? t("customers.customerFlows.section.currentStep", { name: flow.currentStep.name }) : flow.serviceFlow.description || flow.serviceFlow.name}
          </p>
        </div>
        {steps.length > 0 && (
          <Meter value={(done / steps.length) * 100} label={t("customers.customerFlows.section.progress", { done, total: steps.length })} className="w-40" />
        )}
        <Button variant="ghost" size="sm" onClick={onToggleExpand} aria-expanded={isExpanded}>
          {isExpanded ? t("customers.customerFlows.section.hide") : t("customers.customerFlows.section.show")}
        </Button>
      </div>

      {isExpanded &&
        (isLoading ? (
          <SkeletonLine className="mx-6 mb-4 h-32" />
        ) : isError ? (
          <InlineError onRetry={refetch} retrying={isRefetching} className="mx-6 mb-4">
            {t("customers.customerFlows.section.stepsError")}
          </InlineError>
        ) : flowDetail ? (
          <>
            <CustomerServiceFlowTimeline
              steps={flowDetail.serviceFlow.steps}
              organizationId={orgId}
              customerId={customerId}
              customerServiceFlowId={flow.id}
              folderId={flowDetail.folderId ?? null}
            />
            <CustomerServiceFlowFinancialEntriesSection
              organizationId={orgId}
              customerId={customerId}
              customerServiceFlowId={flow.id}
            />
          </>
        ) : null)}
    </li>
  );
}
