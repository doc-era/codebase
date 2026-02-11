"use client";

import { useState } from "react";
import { Briefcase, Plus } from "lucide-react";
import { CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { BaseSectionProps } from "./types";
import { CollapsibleCard } from "../../ui/CollapsibleCard";
import { useCustomerServiceFlowsListQuery } from "@/hooks/api/customer-service-flows/use-customer-service-flows-list.query";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { Skeleton } from "@/components/ui/skeleton";
import { CreateCustomerServiceFlowDialog } from "../CreateCustomerServiceFlowDialog";
import { CustomerServiceFlowTimeline } from "../CustomerServiceFlowTimeline";
import { CustomerServiceFlowFinancialEntriesSection } from "../CustomerServiceFlowFinancialEntriesSection";
import { useCustomerServiceFlowQuery } from "@/hooks/api/customer-service-flows/use-customer-service-flow.query";

interface CustomerServiceFlowsSectionProps extends BaseSectionProps {
  orgId: string;
}

export function CustomerServiceFlowsSection({
  customer,
  orgId,
}: CustomerServiceFlowsSectionProps) {
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [expandedFlowId, setExpandedFlowId] = useState<string | null>(null);

  const { data: flowsData, isLoading } = useCustomerServiceFlowsListQuery(
    orgId,
    customer.id,
    { limit: 100 }
  );

  const flows = flowsData?.data || [];

  return (
    <>
      <CollapsibleCard
        id="customer-service-flows"
        header={
          <div className="flex items-center justify-between w-full">
            <CardTitle className="text-base flex items-center gap-2">
              <Briefcase className="h-4 w-4" />
              Serviços Contratados
              {flows.length > 0 && (
                <span className="text-sm font-normal text-muted-foreground">
                  ({flows.length})
                </span>
              )}
            </CardTitle>
            <OrganizationPermissionGuard permission="customers.read">
              <Button
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation();
                  setLinkDialogOpen(true);
                }}
              >
                <Plus className="h-4 w-4 mr-2" />
                Contratar Serviço
              </Button>
            </OrganizationPermissionGuard>
          </div>
        }
      >
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : flows.length > 0 ? (
          <div className="space-y-6">
            {flows.map((flow) => (
              <ServiceFlowCard
                key={flow.id}
                flow={flow}
                orgId={orgId}
                customerId={customer.id}
                isExpanded={expandedFlowId === flow.id}
                onToggleExpand={() =>
                  setExpandedFlowId(expandedFlowId === flow.id ? null : flow.id)
                }
              />
            ))}
          </div>
        ) : (
          <div className="py-8 text-center">
            <p className="text-sm text-muted-foreground">
              Nenhum serviço contratado para este cliente
            </p>
          </div>
        )}
      </CollapsibleCard>

      <CreateCustomerServiceFlowDialog
        open={linkDialogOpen}
        onOpenChange={setLinkDialogOpen}
        organizationId={orgId}
        customerId={customer.id}
      />
    </>
  );
}

function ServiceFlowCard({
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
  const { data: flowDetail, isLoading } = useCustomerServiceFlowQuery(
    orgId,
    customerId,
    flow.id
  );

  return (
    <div className="border rounded-lg p-4 space-y-4">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <h4 className="font-semibold text-sm">{flow.name}</h4>
          <p className="text-xs text-muted-foreground mt-1">
            {flow.serviceFlow.description || flow.serviceFlow.name}
          </p>
          {flow.currentStep && (
            <p className="text-xs text-muted-foreground mt-1">
              Etapa atual: {flow.currentStep.name}
            </p>
          )}
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={onToggleExpand}
        >
          {isExpanded ? "Ocultar" : "Ver Timeline"}
        </Button>
      </div>

      {isExpanded && (
        <div className="pt-4 border-t space-y-6">
          {isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : flowDetail ? (
            <>
              <CustomerServiceFlowTimeline
                steps={flowDetail.serviceFlow.steps}
                organizationId={orgId}
                customerId={customerId}
                customerServiceFlowId={flow.id}
              />
              <div className="pt-4 border-t">
                <CustomerServiceFlowFinancialEntriesSection
                  organizationId={orgId}
                  customerId={customerId}
                  customerServiceFlowId={flow.id}
                />
              </div>
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}

