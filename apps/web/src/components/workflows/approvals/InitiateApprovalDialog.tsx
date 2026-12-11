import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button, InlineError } from "@/components/de";
import { dialogClass, dialogTitleClass, inputClass, labelClass } from "@/components/customers/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useListApprovalPoliciesQuery } from "@/hooks/api/workflows/policies/use-list-approval-policies.query";
import { useInitiateWorkflowMutation } from "@/hooks/api/workflows/approvals/use-initiate-workflow.mutation";
import { useDocumentVersionsQuery } from "@/hooks/api/documents/use-document-versions.query";
import { ApprovalPolicy } from "@/types/approval-workflows";
import { formatApprovalDateTime } from "./format-approval-date";
import { useDateFnsLocale } from "@/i18n/date-locale";

interface InitiateApprovalDialogProps {
  organizationId: string;
  documentId: string;
  documentName: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
  defaultVersionId?: string;
}

function PolicyDetails({ policy }: { policy: ApprovalPolicy }) {
  const t = useTranslations();
  return (
    <div className="flex flex-col gap-3 rounded-de-md bg-de-surface-sunken p-4 text-sm">
        <div>
          <p className="m-0 font-medium">{t("workflows.approvals.initiate.policyDescription")}</p>
          <p className="m-0 text-de-ink-muted">
            {policy.description || t("workflows.approvals.initiate.noDescription")}
          </p>
        </div>
        <div>
          <p className="m-0 font-medium">{t("workflows.approvals.initiate.policySteps", { count: policy.steps.length })}</p>
          <ul className="m-0 mt-1 flex list-none flex-col gap-1 p-0 text-de-ink-muted">
            {policy.steps.map((step) => (
              <li key={step.id}>
                {step.stepOrder}. {step.stepName}
                {step.isRequired && (
                  <span className="text-de-danger ml-1">*</span>
                )}
              </li>
            ))}
          </ul>
        </div>
    </div>
  );
}

export function InitiateApprovalDialog({
  organizationId,
  documentId,
  documentName,
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
  trigger,
  defaultVersionId = "",
}: InitiateApprovalDialogProps) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const [internalOpen, setInternalOpen] = useState(false);
  const [selectedPolicyId, setSelectedPolicyId] = useState<string>("");
  const [selectedVersionId, setSelectedVersionId] = useState<string>(defaultVersionId);

  // Update selectedVersionId when defaultVersionId changes
  useEffect(() => {
    if (defaultVersionId) {
      setSelectedVersionId(defaultVersionId);
    }
  }, [defaultVersionId]);

  // Use controlled or uncontrolled mode
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = controlledOnOpenChange || setInternalOpen;

  const {
    data: policiesData,
    isLoading: loadingPolicies,
    isError: policiesFailed,
    refetch: retryPolicies,
    isRefetching: isRetryingPolicies,
  } = useListApprovalPoliciesQuery({
    orgId: organizationId,
    isActive: true,
    enabled: open,
  });

  const {
    data: versionsData,
    isLoading: loadingVersions,
    isError: versionsFailed,
    refetch: retryVersions,
    isRefetching: isRetryingVersions,
  } = useDocumentVersionsQuery({
      organizationId,
      documentId,
      enabled: open,
    });

  const initiateMutation = useInitiateWorkflowMutation();

  const policies = policiesData?.policies || [];
  const versions = versionsData?.versions || [];
  const selectedPolicy = policies.find((p) => p.id === selectedPolicyId);

  // Auto-select the latest version (highest version number) when versions are loaded
  if (versions.length > 0 && !selectedVersionId) {
    const latestVersion = versions.reduce((latest, current) =>
      current.versionNumber > latest.versionNumber ? current : latest
    );
    setSelectedVersionId(latestVersion.id);
  }

  const handleInitiate = () => {
    if (!selectedPolicyId || !selectedVersionId) return;

    initiateMutation.mutate(
      {
        orgId: organizationId,
        documentId,
        data: {
          policyId: selectedPolicyId,
          documentVersionId: selectedVersionId,
        },
      },
      {
        onSuccess: () => {
          setOpen(false);
          setSelectedPolicyId("");
          setSelectedVersionId("");
        },
      }
    );
  };

  const description = t.rich("workflows.approvals.initiate.description", {
    name: documentName,
    strong: (chunks) => <strong>{chunks}</strong>,
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger && <DialogTrigger asChild>{trigger}</DialogTrigger>}
      <DialogContent className={`${dialogClass} max-w-2xl max-h-[90vh] overflow-y-auto`}>
        <DialogHeader>
          <DialogTitle className={dialogTitleClass}>{t("workflows.approvals.initiate.title")}</DialogTitle>
          <DialogDescription>
            {description}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <label htmlFor="version" className={labelClass}>{t("workflows.approvals.initiate.versionLabel")}</label>
            <Select
              value={selectedVersionId}
              onValueChange={setSelectedVersionId}
            >
              <SelectTrigger id="version" className={inputClass}>
                <SelectValue placeholder={t("workflows.approvals.initiate.versionPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {loadingVersions ? (
                  <SelectItem value="loading" disabled>
                    {t("workflows.approvals.initiate.loading")}
                  </SelectItem>
                ) : versionsFailed && versions.length === 0 ? (
                  <SelectItem value="error" disabled>
                    {t("workflows.approvals.initiate.versionsError")}
                  </SelectItem>
                ) : versions.length === 0 ? (
                  <SelectItem value="empty" disabled>
                    {t("workflows.approvals.initiate.versionsEmpty")}
                  </SelectItem>
                ) : (
                  versions
                    .sort((a, b) => b.versionNumber - a.versionNumber)
                    .map((version) => (
                      <SelectItem key={version.id} value={version.id}>
                        {version.uploadNotes
                          ? t("workflows.approvals.initiate.versionOptionWithNotes", {
                              version: version.versionNumber,
                              date: formatApprovalDateTime(version.createdAt, dateLocale),
                              notes: version.uploadNotes,
                            })
                          : t("workflows.approvals.initiate.versionOption", {
                              version: version.versionNumber,
                              date: formatApprovalDateTime(version.createdAt, dateLocale),
                            })}
                      </SelectItem>
                    ))
                )}
              </SelectContent>
            </Select>
            {versionsFailed && (
              <InlineError onRetry={retryVersions} retrying={isRetryingVersions}>
                {t("workflows.approvals.initiate.versionsLoadFailed")}
              </InlineError>
            )}
            <p className="m-0 text-xs text-de-ink-muted">
              {t("workflows.approvals.initiate.versionHint")}
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="policy" className={labelClass}>{t("workflows.approvals.initiate.policyLabel")}</label>
            <Select
              value={selectedPolicyId}
              onValueChange={setSelectedPolicyId}
            >
              <SelectTrigger id="policy" className={inputClass}>
                <SelectValue placeholder={t("workflows.approvals.initiate.policyPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {loadingPolicies ? (
                  <SelectItem value="loading" disabled>
                    {t("workflows.approvals.initiate.loading")}
                  </SelectItem>
                ) : policiesFailed && policies.length === 0 ? (
                  <SelectItem value="error" disabled>
                    {t("workflows.approvals.initiate.policiesError")}
                  </SelectItem>
                ) : policies.length === 0 ? (
                  <SelectItem value="empty" disabled>
                    {t("workflows.approvals.initiate.policiesEmpty")}
                  </SelectItem>
                ) : (
                  policies.map((policy) => (
                    <SelectItem key={policy.id} value={policy.id}>
                      {policy.name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
            {policiesFailed && (
              <InlineError onRetry={retryPolicies} retrying={isRetryingPolicies}>
                {t("workflows.approvals.initiate.policiesLoadFailed")}
              </InlineError>
            )}
          </div>

          {selectedPolicy && <PolicyDetails policy={selectedPolicy} />}
        </div>

        <DialogFooter>
          <Button
            variant="secondary"
            onClick={() => setOpen(false)}
            disabled={initiateMutation.isPending}
          >
            {t("workflows.approvals.initiate.cancel")}
          </Button>
          <Button
            variant="primary"
            onClick={handleInitiate}
            disabled={
              !selectedPolicyId ||
              !selectedVersionId ||
              initiateMutation.isPending
            }
          >
            {initiateMutation.isPending
              ? t("workflows.approvals.initiate.submitting")
              : t("workflows.approvals.initiate.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
