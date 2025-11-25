"use client";

import { useMemo, useState } from "react";
import {
  CustomerServiceFlowStep,
  CustomerServiceFlowStepStatus,
} from "@/hooks/api/customer-service-flows/use-customer-service-flow.query";
import {
  CheckCircle2,
  Clock,
  FileText,
  AlertCircle,
  Plus,
  ArrowRight,
  Eye,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { UploadCustomerServiceFlowStepDocumentDialog } from "./UploadCustomerServiceFlowStepDocumentDialog";
import { useAdvanceCustomerServiceFlowStepMutation } from "@/hooks/api/customer-service-flows/use-advance-customer-service-flow-step.mutation";
import { buildDocumentUrl } from "@/utils/buildDocumentUrl";

interface CustomerServiceFlowTimelineProps {
  steps: CustomerServiceFlowStep[];
  organizationId: string;
  customerId: string;
  customerServiceFlowId: string;
}

export function CustomerServiceFlowTimeline({
  steps,
  organizationId,
  customerId,
  customerServiceFlowId,
}: CustomerServiceFlowTimelineProps) {
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedDocument, setSelectedDocument] = useState<{
    stepId: string;
    serviceFlowStepDocumentId: string;
    documentName: string;
  } | null>(null);

  const advanceMutation = useAdvanceCustomerServiceFlowStepMutation({
    organizationId,
    customerId,
    customerServiceFlowId,
  });

  const getStatusConfig = (status: CustomerServiceFlowStepStatus) => {
    switch (status) {
      case "completed":
        return {
          icon: CheckCircle2,
          bgColor: "bg-green-100",
          iconColor: "text-green-600",
          borderColor: "border-green-300",
        };
      case "current":
        return {
          icon: Clock,
          bgColor: "bg-primary/10",
          iconColor: "text-primary",
          borderColor: "border-primary",
        };
      case "not_started":
      default:
        return {
          icon: Clock,
          bgColor: "bg-gray-100",
          iconColor: "text-gray-500",
          borderColor: "border-gray-300",
        };
    }
  };

  const sortedSteps = [...steps].sort((a, b) =>
    a.lexorank.localeCompare(b.lexorank)
  );

  // Find the current step
  const currentStep = sortedSteps.find((s) => s.status === "current");
  console.log(sortedSteps);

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

  console.log(currentStep);

  return (
    <div className="w-full overflow-x-auto">
      <div className="flex items-start gap-2 min-w-max py-4">
        {sortedSteps.map((step, index) => {
          const config = getStatusConfig(step.status);
          const Icon = config.icon;
          const isCurrentStep = currentStep?.id === step.id;

          return (
            <div key={step.id} className="flex items-start">
              {/* Step Card */}
              <div className="flex flex-col items-center gap-2 min-w-[140px]">
                {/* Step name */}
                <div className="flex flex-col items-center gap-0.5 max-w-[140px]">
                  <p
                    className={cn(
                      "text-xs font-medium text-center truncate w-full",
                      isCurrentStep && "text-primary font-semibold"
                    )}
                    title={step.name}
                  >
                    {step.name}
                  </p>
                </div>

                {/* Icon with status */}
                <div
                  className={cn("relative", isCurrentStep && "animate-pulse")}
                >
                  <div
                    className={cn(
                      "h-12 w-12 rounded-full border-2 flex items-center justify-center",
                      config.bgColor,
                      config.borderColor,
                      isCurrentStep && "ring-2 ring-primary ring-offset-2"
                    )}
                  >
                    <Icon className={cn("h-6 w-6", config.iconColor)} />
                  </div>
                </div>

                {/* Advance button for current step */}
                {isCurrentStep && canAdvanceCurrentStep && (
                  <div className="mt-2 w-full flex justify-center">
                    <Button
                      size="sm"
                      variant="default"
                      className="h-7 text-xs px-3"
                      onClick={() => advanceMutation.mutate()}
                      disabled={advanceMutation.isPending}
                    >
                      {advanceMutation.isPending ? (
                        <>
                          <Clock className="h-3 w-3 mr-1 animate-spin" />
                          Avançando...
                        </>
                      ) : (
                        <>
                          <ArrowRight className="h-3 w-3 mr-1" />
                          Finalizar Step
                        </>
                      )}
                    </Button>
                  </div>
                )}

                {/* Documents list */}
                {step.documents && step.documents.length > 0 && (
                  <div className="mt-2 w-full space-y-1">
                    {step.documents.map((doc) => (
                      <div
                        key={doc.id}
                        className={cn(
                          "flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded group",
                          doc.isUploaded
                            ? "bg-green-50 text-green-700"
                            : doc.isRequired
                              ? "bg-red-50 text-red-700"
                              : "bg-gray-50 text-gray-600"
                        )}
                        title={doc.name}
                      >
                        {doc.isUploaded ? (
                          <CheckCircle2 className="h-3 w-3 flex-shrink-0" />
                        ) : doc.isRequired ? (
                          <AlertCircle className="h-3 w-3 flex-shrink-0" />
                        ) : (
                          <FileText className="h-3 w-3 flex-shrink-0" />
                        )}
                        <span className="truncate flex-1">{doc.name}</span>
                        {doc.isRequired && !doc.isUploaded && (
                          <span className="text-[9px] font-semibold">*</span>
                        )}
                        {doc.isUploaded && doc.uploadedDocumentId ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-4 w-4 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={(e) => {
                              e.stopPropagation();
                              window.open(
                                buildDocumentUrl(
                                  organizationId,
                                  doc.uploadedDocumentId!
                                ),
                                "_blank"
                              );
                            }}
                            title="Visualizar documento"
                          >
                            <Eye className="h-3 w-3" />
                          </Button>
                        ) : !doc.isUploaded ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-4 w-4 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedDocument({
                                stepId: step.id,
                                serviceFlowStepDocumentId: doc.id,
                                documentName: doc.name,
                              });
                              setUploadDialogOpen(true);
                            }}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Connector line */}
              {index < sortedSteps.length - 1 && (
                <div className="flex items-center px-2">
                  <div
                    className={cn(
                      "h-0.5 w-8",
                      step.status === "completed" &&
                        sortedSteps[index + 1].status === "completed"
                        ? "bg-green-500"
                        : step.status === "completed"
                          ? "bg-gradient-to-r from-green-500 to-gray-300"
                          : step.status === "current"
                            ? "bg-primary"
                            : "bg-gray-300"
                    )}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {selectedDocument && (
        <UploadCustomerServiceFlowStepDocumentDialog
          open={uploadDialogOpen}
          onOpenChange={setUploadDialogOpen}
          organizationId={organizationId}
          customerId={customerId}
          customerServiceFlowId={customerServiceFlowId}
          stepId={selectedDocument.stepId}
          serviceFlowStepDocumentId={selectedDocument.serviceFlowStepDocumentId}
          documentName={selectedDocument.documentName}
        />
      )}
    </div>
  );
}
