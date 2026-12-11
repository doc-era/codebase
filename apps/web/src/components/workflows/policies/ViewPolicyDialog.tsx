"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ApprovalPolicy } from "@/types/approval-workflows";
import { useGetApprovalPolicyQuery } from "@/hooks/api/workflows/policies/use-get-approval-policy.query";
import { RoleBadge } from "@/components/workflows/shared/RoleBadge";
import { Loader2, Edit, Trash2, CheckCircle2, XCircle } from "lucide-react";
import { PanelError } from "@/components/de";
import { EditPolicyDialog } from "./EditPolicyDialog";
import { DeletePolicyDialog } from "./DeletePolicyDialog";
import { TRIGGER_TYPE_LABELS } from "./trigger-type-labels";

interface ViewPolicyDialogProps {
  policy: ApprovalPolicy;
  orgId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ViewPolicyDialog({
  policy,
  orgId,
  open,
  onOpenChange,
}: ViewPolicyDialogProps) {
  const t = useTranslations();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data, isLoading, isError, refetch, isRefetching } = useGetApprovalPolicyQuery({
    orgId,
    policyId: policy.id,
    enabled: open,
  });

  const handleEdit = () => {
    onOpenChange(false);
    setEditOpen(true);
  };

  const handleDelete = () => {
    onOpenChange(false);
    setDeleteOpen(true);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{policy.name}</DialogTitle>
            <DialogDescription>
              {t("workflows.policies.view.description")}
            </DialogDescription>
          </DialogHeader>

          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : isError && !data ? (
            <PanelError
              title={t("workflows.policies.view.loadError")}
              onRetry={refetch}
              retrying={isRefetching}
              className="py-6"
            />
          ) : data ? (
            <div className="space-y-6">
              <div className="space-y-4">
                <div>
                  <h4 className="text-sm font-medium mb-2">{t("workflows.policies.view.status")}</h4>
                  <Badge variant={data.isActive ? "default" : "outline"}>
                    {data.isActive ? (
                      <>
                        <CheckCircle2 className="mr-1 h-3 w-3" />
                        {t("workflows.policies.view.active")}
                      </>
                    ) : (
                      <>
                        <XCircle className="mr-1 h-3 w-3" />
                        {t("workflows.policies.view.inactive")}
                      </>
                    )}
                  </Badge>
                </div>

                {data.description && (
                  <div>
                    <h4 className="text-sm font-medium mb-2">{t("workflows.policies.view.descriptionLabel")}</h4>
                    <p className="text-sm text-muted-foreground">
                      {data.description}
                    </p>
                  </div>
                )}

                <div>
                  <h4 className="text-sm font-medium mb-2">{t("workflows.policies.view.triggerLabel")}</h4>
                  <Badge variant="secondary">
                    {t(TRIGGER_TYPE_LABELS[data.triggerType])}
                  </Badge>
                </div>

                <div>
                  <h4 className="text-sm font-medium mb-2">
                    {t("workflows.policies.view.docTypes")}
                  </h4>
                  {data.documentTypes && data.documentTypes.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {data.documentTypes.map((docType) => (
                        <Badge key={docType.id} variant="outline">
                          {docType.name}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {t("workflows.policies.view.allDocuments")}
                    </p>
                  )}
                </div>
              </div>

              <Separator />

              <div>
                <h4 className="text-sm font-medium mb-4">
                  {t("workflows.policies.view.steps", { count: data.steps.length })}
                </h4>
                <div className="space-y-4">
                  {data.steps
                    .sort((a, b) => a.stepOrder - b.stepOrder)
                    .map((step, index) => (
                      <div
                        key={step.id}
                        className="border rounded-lg p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <Badge variant="outline">{t("workflows.policies.view.stepBadge", { order: index + 1 })}</Badge>
                              <span className="font-medium">
                                {step.stepName}
                              </span>
                              {step.isRequired && (
                                <Badge variant="secondary" className="text-xs">
                                  {t("workflows.policies.view.required")}
                                </Badge>
                              )}
                            </div>
                            {step.slaHours && (
                              <p className="text-sm text-muted-foreground">
                                {t("workflows.policies.view.sla", { hours: step.slaHours })}
                              </p>
                            )}
                          </div>
                        </div>

                        <div>
                          <p className="text-sm text-muted-foreground mb-2">
                            {t("workflows.policies.view.approvers")}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {step.approverRoles &&
                            step.approverRoles.length > 0 ? (
                              step.approverRoles.map((role) => (
                                <RoleBadge key={role.id} role={role} />
                              ))
                            ) : (
                              <span className="text-sm text-muted-foreground">
                                {t("workflows.policies.view.noRoles")}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          ) : null}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={handleEdit}>
              <Edit className="mr-2 h-4 w-4" />
              {t("workflows.policies.view.edit")}
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              <Trash2 className="mr-2 h-4 w-4" />
              {t("workflows.policies.view.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <EditPolicyDialog
        policy={policy}
        orgId={orgId}
        open={editOpen}
        onOpenChange={(open) => {
          setEditOpen(open);
          if (!open) {
            // Re-open view dialog when edit closes
            onOpenChange(true);
          }
        }}
      />

      <DeletePolicyDialog
        policy={policy}
        orgId={orgId}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />
    </>
  );
}
