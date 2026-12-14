"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { CustomerServiceFlowStep } from "@/hooks/api/customer-service-flows/use-customer-service-flow.query";
import { Check, Loader2 } from "lucide-react";
import { Badge, Button } from "@/components/de";
import { cn } from "@/lib/utils";
import { UploadCustomerServiceFlowStepDocumentDialog } from "./UploadCustomerServiceFlowStepDocumentDialog";
import { useAdvanceCustomerServiceFlowStepMutation } from "@/hooks/api/customer-service-flows/use-advance-customer-service-flow-step.mutation";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useCustomerSettingsQuery } from "@/hooks/api/customers/use-customer-settings.query";
import { useCustomerPortalAccess } from "@/hooks/api/customers/use-customer-portal-access.query";
import { useCustomerQuery } from "@/hooks/api/customers/use-customer.query";
import { CreateDocumentRequestDialog, type DocumentRequestPrefill } from "./CreateDocumentRequestDialog";
import { buildDocumentUrl } from "@/utils/buildDocumentUrl";

interface CustomerServiceFlowTimelineProps {
  steps: CustomerServiceFlowStep[];
  organizationId: string;
  customerId: string;
  customerServiceFlowId: string;
  folderId?: string | null;
}

export function CustomerServiceFlowTimeline({
  steps,
  organizationId,
  customerId,
  customerServiceFlowId,
  folderId,
}: CustomerServiceFlowTimelineProps) {
  const t = useTranslations();
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<{
    stepId: string;
    serviceFlowStepDocumentId: string;
    documentName: string;
  } | null>(null);

  const [requestPrefill, setRequestPrefill] = useState<DocumentRequestPrefill | null>(null);

  const { hasPermission } = useOrganization();
  const canRequest = hasPermission("customers.portal_share");
  const { data: customerSettings } = useCustomerSettingsQuery(organizationId);
  const portalOn = canRequest && !!customerSettings?.portalEnabled;
  const { data: portalAccess } = useCustomerPortalAccess(organizationId, customerId, portalOn);
  const { data: customer } = useCustomerQuery(organizationId, customerId, portalOn);
  const canRequestFromClient = portalOn && portalAccess?.status === "active";

  const advanceMutation = useAdvanceCustomerServiceFlowStepMutation({
    organizationId,
    customerId,
    customerServiceFlowId,
  });

  const sortedSteps = [...steps].sort((a, b) =>
    a.lexorank.localeCompare(b.lexorank)
  );

  // Find the current step
  const currentStep = sortedSteps.find((s) => s.status === "current");

  // Check if current step can be advanced (all required documents uploaded)
  const canAdvanceCurrentStep = useMemo(() => {
    if (!currentStep) {
      return false;
    }

    if (currentStep.documents.length === 0) {
      return true;
    }

    return currentStep.documents.every(
      (doc) => !doc.isRequired || doc.isUploaded
    );
  }, [currentStep]);


  const missing = currentStep?.documents.filter((d) => d.isRequired && !d.isUploaded) ?? [];

  const summary = (step: CustomerServiceFlowStep) => {
    if (step.documents.length === 0) return t("customers.serviceFlows.node.noDocuments");
    const sent = step.documents.filter((d) => d.isUploaded).length;
    return t("customers.customerFlows.timeline.summary", { sent, total: step.documents.length });
  };

  return (
    <>
      <ol className="m-0 list-none p-0" aria-label={t("customers.customerFlows.timeline.aria")}>
        {sortedSteps.map((step, index) => {
          const isCurrent = currentStep?.id === step.id;
          const isDone = step.status === "completed";

          return (
            <li
              key={step.id}
              aria-current={isCurrent ? "step" : undefined}
              className={cn("flex gap-3 border-t border-de-border px-6 py-3.5", isCurrent && "bg-de-brand-soft")}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full font-de-mono text-xs",
                  isDone
                    ? "bg-de-success-soft text-de-success"
                    : isCurrent
                      ? "bg-de-brand text-de-on-brand"
                      : "bg-de-surface-sunken text-de-ink-muted"
                )}
              >
                {isDone ? <Check className="size-3.5" /> : index + 1}
              </span>

              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{step.name}</span>
                    {isDone && <Badge tone="success">{t("customers.customerFlows.timeline.done")}</Badge>}
                    {isCurrent && <Badge tone="info">{t("customers.customerFlows.timeline.current")}</Badge>}
                  </div>
                  {!isCurrent && <p className="m-0 text-xs text-de-ink-muted">{summary(step)}</p>}
                </div>

                {step.documents.length > 0 && (isCurrent || step.documents.some((d) => d.isUploaded)) && (
                  <ul className="m-0 list-none rounded-de-md border border-de-border bg-de-surface px-3 py-0.5">
                    {step.documents.map((doc) => (
                      <li
                        key={doc.id}
                        className="flex min-h-9 flex-wrap items-center gap-2.5 border-t border-de-border py-1 first:border-t-0"
                      >
                        <span className="min-w-[160px] flex-1 break-words">{doc.name}</span>
                        {doc.isUploaded ? (
                          <Badge tone="success">{t("customers.customerFlows.timeline.sent")}</Badge>
                        ) : doc.isRequired ? (
                          <Badge tone="warning">{t("customers.customerFlows.timeline.missing")}</Badge>
                        ) : (
                          <Badge>{t("customers.serviceFlows.docs.optionalBadge")}</Badge>
                        )}
                        {doc.isUploaded && doc.uploadedDocumentId ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              window.open(buildDocumentUrl(organizationId, doc.uploadedDocumentId!), "_blank")
                            }
                          >
                            {t("customers.customerFlows.timeline.open")}
                          </Button>
                        ) : !doc.isUploaded ? (
                          <>
                            {canRequestFromClient && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setRequestPrefill({
                                    customerServiceFlowStepId: step.id,
                                    serviceFlowStepDocumentId: doc.id,
                                    documentName: doc.name,
                                  })
                                }
                              >
                                {t("customers.customerFlows.timeline.requestFromCustomer")}
                              </Button>
                            )}
                            <Button
                              size="sm"
                              onClick={() => {
                                setSelectedDocument({
                                  stepId: step.id,
                                  serviceFlowStepDocumentId: doc.id,
                                  documentName: doc.name,
                                });
                                setUploadDialogOpen(true);
                              }}
                            >
                              {t("customers.customerFlows.timeline.send")}
                            </Button>
                          </>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}

                {isCurrent && (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => advanceMutation.mutate()}
                      disabled={!canAdvanceCurrentStep || advanceMutation.isPending}
                    >
                      {advanceMutation.isPending && <Loader2 className="animate-spin" />}
                      {t("customers.customerFlows.timeline.complete")}
                    </Button>
                    {missing.length > 0 && (
                      <span className="text-xs text-de-ink-muted">
                        {t("customers.customerFlows.timeline.sendToComplete", { names: missing.map((d) => d.name).join(", ") })}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {canRequestFromClient && (
        <CreateDocumentRequestDialog
          open={!!requestPrefill}
          onOpenChange={(open) => !open && setRequestPrefill(null)}
          organizationId={organizationId}
          customerId={customerId}
          customerFolderId={customer?.folderId}
          prefill={requestPrefill}
        />
      )}

      {selectedDocument && (
        <UploadCustomerServiceFlowStepDocumentDialog
          open={uploadDialogOpen}
          onOpenChange={setUploadDialogOpen}
          organizationId={organizationId}
          customerId={customerId}
          customerServiceFlowId={customerServiceFlowId}
          folderId={folderId}
          stepId={selectedDocument.stepId}
          serviceFlowStepDocumentId={selectedDocument.serviceFlowStepDocumentId}
          documentName={selectedDocument.documentName}
        />
      )}
    </>
  );
}
