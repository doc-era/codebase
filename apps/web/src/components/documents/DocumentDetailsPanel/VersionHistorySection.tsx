"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { FileStack, Upload } from "lucide-react";
import { InlineError, PanelEmpty, PanelSection, SectionAction, SkeletonLine } from "@/components/de";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { useDocumentVersionsQuery } from "@/hooks/api/documents/use-document-versions.query";
import { useDownloadFileMutation } from "@/hooks/api/storage/use-download-file.mutation";
import { useDeleteVersionMutation } from "@/hooks/api/documents/use-delete-version.mutation";
import { useDocumentWorkflowsQuery } from "@/hooks/api/workflows/approvals/use-document-workflows.query";
import { usePendingApprovalsQuery } from "@/hooks/api/workflows/approvals/use-pending-approvals.query";
import { useOrganizationProducts } from "@/hooks/use-product";
import { ApprovalWorkflow } from "@/types/approval-workflows";
import { UploadVersionDialog } from "../documents/dialogs/UploadVersionDialog";
import { ViewSignaturesDialog } from "./ViewSignaturesDialog";
import { VersionApprovalSheet } from "./VersionApprovalSheet";
import { VersionItem } from "./VersionItem";
import { VersionApprovals } from "./VersionApprovals";
import { DeleteVersionDialog } from "./DeleteVersionDialog";
import { DocumentSectionProps, PreviewVersion } from "./types";

interface VersionHistorySectionProps extends DocumentSectionProps {
  currentUserId: string;
  onPreviewVersion: (preview: PreviewVersion) => void;
  onInitiateApproval?: (versionId: string) => void;
}

type VersionRef = { versionId: string; versionNumber: number };

export function VersionHistorySection({
  selectedNode,
  orgId,
  currentUserId,
  onPreviewVersion,
  onInitiateApproval,
}: VersionHistorySectionProps) {
  const t = useTranslations();
  const [uploadVersionOpen, setUploadVersionOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState<VersionRef | null>(null);
  const [signaturesDialog, setSignaturesDialog] = useState<VersionRef | null>(null);
  const [approvalSheet, setApprovalSheet] = useState<VersionRef | null>(null);
  const [expandedApprovals, setExpandedApprovals] = useState<Set<string>>(new Set());

  const { hasProduct } = useOrganizationProducts(orgId);
  const hasWorkflowsProduct = useMemo(() => hasProduct("document-workflows"), [hasProduct]);

  const {
    data: versionsData,
    isLoading: isLoadingVersions,
    isError: versionsFailed,
    refetch: retryVersions,
    isRefetching: isRetryingVersions,
  } = useDocumentVersionsQuery({
    organizationId: orgId,
    documentId: selectedNode.id,
    enabled: selectedNode.type === "document",
  });

  const workflowsQuery = useDocumentWorkflowsQuery({
    orgId,
    documentId: selectedNode.id,
    enabled: selectedNode.type === "document" && hasWorkflowsProduct,
  });
  const workflowsData = workflowsQuery.data;

  const pendingApprovalsQuery = usePendingApprovalsQuery({ orgId, enabled: hasWorkflowsProduct });
  const pendingApprovalsData = pendingApprovalsQuery.data;

  // Either approvals request failing leaves the per-version approvals incomplete.
  const approvalsFailed = workflowsQuery.isError || pendingApprovalsQuery.isError;
  const isRetryingApprovals = workflowsQuery.isRefetching || pendingApprovalsQuery.isRefetching;
  const retryApprovals = () => {
    if (workflowsQuery.isError) workflowsQuery.refetch();
    if (pendingApprovalsQuery.isError) pendingApprovalsQuery.refetch();
  };

  // versionId -> workflow, for the status badge and the approval sheet.
  const versionWorkflowMap = useMemo(() => {
    const map = new Map<string, ApprovalWorkflow>();
    workflowsData?.forEach((workflow) => map.set(workflow.documentVersionId, workflow));
    return map;
  }, [workflowsData]);

  // Workflows the current user can act on.
  const approvableWorkflowIds = useMemo(
    () => new Set(pendingApprovalsData?.workflows?.map((w) => w.id) || []),
    [pendingApprovalsData]
  );

  const getVersionWorkflows = (versionId: string) =>
    workflowsData ? workflowsData.filter((w) => w.documentVersionId === versionId) : [];

  const toggleApprovalSection = (versionId: string) => {
    setExpandedApprovals((prev) => {
      const next = new Set(prev);
      if (next.has(versionId)) next.delete(versionId);
      else next.add(versionId);
      return next;
    });
  };

  const downloadMutation = useDownloadFileMutation();
  const deleteVersionMutation = useDeleteVersionMutation({ organizationId: orgId, documentId: selectedNode.id });

  const handleDownload = async (storageFileId: string) => {
    try {
      const data = await downloadMutation.mutateAsync(storageFileId);
      const link = document.createElement("a");
      link.href = data.url;
      link.download = "";
      link.target = "_blank";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Failed to download file:", error);
    }
  };

  const handleDeleteConfirm = () => {
    if (deleteConfirmation) {
      deleteVersionMutation.mutate(
        { versionId: deleteConfirmation.versionId },
        { onSuccess: () => setDeleteConfirmation(null) }
      );
    }
  };

  const versions = versionsData?.versions;

  return (
    <OrganizationPermissionGuard permission="documents.view">
      <PanelSection
        title={t("documents.versions.title")}
        collapsibleId="version-history"
        flush
        action={
          <OrganizationPermissionGuard permission="documents.create">
            <SectionAction onClick={() => setUploadVersionOpen(true)}>
              <Upload strokeWidth={2} aria-hidden="true" />
              {t("documents.explorer.panel.newVersion")}
            </SectionAction>
          </OrganizationPermissionGuard>
        }
      >
        {isLoadingVersions && (
          <div className="flex flex-col gap-3 px-5 pb-4" aria-busy="true">
            {[1, 2, 3].map((i) => (
              <SkeletonLine key={i} className="h-[72px] w-full" />
            ))}
          </div>
        )}

        {!isLoadingVersions && versionsFailed && !versions?.length && (
          <InlineError onRetry={retryVersions} retrying={isRetryingVersions} className="mx-5 mb-4">
            {t("documents.versions.loadError")}
          </InlineError>
        )}

        {!isLoadingVersions && !versionsFailed && !versions?.length && (
          <PanelEmpty icon={<FileStack strokeWidth={1.75} />} title={t("documents.versions.emptyTitle")}>
            {t("documents.versions.emptyHint")}
          </PanelEmpty>
        )}

        {!isLoadingVersions && versions && versions.length > 0 && (
          <ul className="m-0 list-none border-t border-de-border p-0">
            {versions.map((version, index) => {
              const ref = { versionId: version.id, versionNumber: version.versionNumber };
              const preview = () =>
                onPreviewVersion({
                  storageFileId: version.storageFile.id,
                  mimeType: version.storageFile.mimeType,
                  fileName: version.storageFile.originalName,
                  versionId: version.id,
                  versionNumber: version.versionNumber,
                });
              return (
                <VersionItem
                  key={version.id}
                  version={version}
                  isCurrent={index === 0}
                  workflow={hasWorkflowsProduct ? versionWorkflowMap.get(version.id) : undefined}
                  canDelete={
                    !!currentUserId && version.uploadedBy?.type === "user" && version.uploadedBy.id === currentUserId
                  }
                  isDownloading={downloadMutation.isPending}
                  isDeleting={deleteVersionMutation.isPending && deleteConfirmation?.versionId === version.id}
                  onPreview={preview}
                  onDownload={() => handleDownload(version.storageFile.id)}
                  onDelete={() => setDeleteConfirmation(ref)}
                  onViewSignatures={() => setSignaturesDialog(ref)}
                  onViewApproval={() => setApprovalSheet(ref)}
                >
                  {hasWorkflowsProduct && (
                    <VersionApprovals
                      orgId={orgId}
                      versionId={version.id}
                      workflows={getVersionWorkflows(version.id)}
                      approvableWorkflowIds={approvableWorkflowIds}
                      expanded={expandedApprovals.has(version.id)}
                      onToggle={() => toggleApprovalSection(version.id)}
                      failed={approvalsFailed}
                      retrying={isRetryingApprovals}
                      onRetry={retryApprovals}
                      onInitiateApproval={onInitiateApproval}
                    />
                  )}
                </VersionItem>
              );
            })}
          </ul>
        )}
      </PanelSection>

      <UploadVersionDialog
        open={uploadVersionOpen}
        onOpenChange={setUploadVersionOpen}
        organizationId={orgId}
        documentId={selectedNode.id}
        documentName={selectedNode.name}
      />

      <DeleteVersionDialog
        versionNumber={deleteConfirmation?.versionNumber ?? null}
        isPending={deleteVersionMutation.isPending}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeleteConfirmation(null)}
      />

      {signaturesDialog && (
        <ViewSignaturesDialog
          open={!!signaturesDialog}
          onOpenChange={(open) => !open && setSignaturesDialog(null)}
          organizationId={orgId}
          documentId={selectedNode.id}
          versionId={signaturesDialog.versionId}
          versionNumber={signaturesDialog.versionNumber}
        />
      )}

      {approvalSheet && hasWorkflowsProduct && (
        <VersionApprovalSheet
          open={!!approvalSheet}
          onOpenChange={(open) => !open && setApprovalSheet(null)}
          workflow={versionWorkflowMap.get(approvalSheet.versionId)}
          versionNumber={approvalSheet.versionNumber}
          orgId={orgId}
        />
      )}
    </OrganizationPermissionGuard>
  );
}
