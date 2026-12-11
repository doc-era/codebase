"use client";

import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { useLocale, useTranslations } from "next-intl";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { useDateTime } from "@/i18n/use-date-time";
import { CheckCircle2, Download, Eye, FileSignature, Loader2, MoreHorizontal, Pencil, Trash2, Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, InlineError, PanelSection, SectionAction } from "@/components/de";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { useOrganizationProducts } from "@/hooks/use-product";
import { useDocumentVersionsQuery } from "@/hooks/api/documents/use-document-versions.query";
import { useDownloadFileMutation } from "@/hooks/api/storage/use-download-file.mutation";
import type { TreeNode } from "@/types/document";
import { DocumentPreviewDialog } from "../preview/DocumentPreviewDialog";
import { UploadVersionDialog } from "../documents/dialogs/UploadVersionDialog";
import { AssignDepartmentsDialog } from "../departments";
import { SuggestedDatesCard } from "../dates";
import { InitiateApprovalDialog } from "../../workflows/approvals/InitiateApprovalDialog";
import { CreateSignatureRequestDialog } from "../signatures/CreateSignatureRequestDialog";
import { VersionHistorySection } from "../DocumentDetailsPanel/VersionHistorySection";
import { SignatureSection } from "../DocumentDetailsPanel/SignatureSection";
import { ImportantDatesSection } from "../DocumentDetailsPanel/ImportantDatesSection";
import { DocumentTypesSection } from "../DocumentDetailsPanel/DocumentTypesSection";
import type { PreviewVersion } from "../DocumentDetailsPanel/types";
import { fileKind, formatFileSize } from "./tree-utils";
import { useCurrentUser } from "@/hooks/use-current-user";
import { contentCreatorName } from "@/lib/content-creator";

type Tab = "details" | "versions" | "signatures";
type DocumentNode = TreeNode & { type: "document" };

export function DocumentPanel({
  node,
  orgId,
  onClose,
  onEdit,
  onDelete,
  className,
}: {
  node: DocumentNode;
  orgId: string;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  className?: string;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const dateLocale = useDateFnsLocale();
  const formatDateTime = useDateTime();
  const [tab, setTab] = useState<Tab>("details");
  const [preview, setPreview] = useState<PreviewVersion | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [departmentsOpen, setDepartmentsOpen] = useState(false);
  const [approvalOpen, setApprovalOpen] = useState(false);
  const [approvalVersionId, setApprovalVersionId] = useState("");
  const [signatureOpen, setSignatureOpen] = useState(false);
  const currentUserId = useCurrentUser()?.id ?? "";

  // A new document starts on its details.
  useEffect(() => setTab("details"), [node.id]);

  const { hasProduct } = useOrganizationProducts(orgId);
  const hasWorkflows = useMemo(() => hasProduct("document-workflows"), [hasProduct]);
  const hasSigner = useMemo(() => hasProduct("document-signer"), [hasProduct]);

  const {
    data: versionsData,
    isError: versionsFailed,
    refetch: retryVersions,
    isRefetching: isRetryingVersions,
  } = useDocumentVersionsQuery({ organizationId: orgId, documentId: node.id, enabled: true });
  const versions = useMemo(() => versionsData?.versions ?? [], [versionsData]);
  const hasPdf = versions.some((v) => v.storageFile?.mimeType?.includes("pdf"));
  const showSignaturesTab = hasSigner && hasPdf;

  const download = useDownloadFileMutation();
  const latest = node.latestVersion;
  const updatedAt = formatDateTime(node.updatedAt);

  const previewVersion = (versionId: string) => {
    const v = versions.find((x) => x.id === versionId);
    if (v) {
      setPreview({
        storageFileId: v.storageFile.id,
        mimeType: v.storageFile.mimeType,
        fileName: v.storageFile.originalName,
        versionId: v.id,
        versionNumber: v.versionNumber,
      });
    }
  };

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "details", label: t("documents.explorer.panel.tabDetails") },
    { id: "versions", label: t("documents.explorer.panel.tabVersions"), count: versions.length || undefined },
    ...(showSignaturesTab ? [{ id: "signatures" as const, label: t("documents.explorer.panel.tabSignatures") }] : []),
  ];

  return (
    <aside
      aria-label={t("documents.explorer.panel.label", { name: node.name })}
      className={cn(
        "flex min-h-0 flex-col overflow-hidden rounded-de-lg border border-de-border bg-de-surface font-de-sans text-sm text-de-ink",
        className
      )}
    >
      <div className="flex flex-col gap-3.5 px-5 py-4">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="grid h-12 w-10 shrink-0 place-items-center rounded-de-sm bg-de-surface-sunken font-de-mono text-[10px] font-semibold text-de-ink-muted"
          >
            {fileKind(node, t)}
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h2 className="m-0 font-de-display text-base leading-[22px] font-semibold break-words">{node.name}</h2>
            {latest && (
              <p className="m-0 font-de-mono text-xs leading-4 text-de-ink-subtle">
                {t("documents.explorer.panel.versionMeta", {
                  version: latest.versionNumber,
                  size: formatFileSize(latest.storageFile.size, locale),
                })}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("documents.explorer.panel.close")}
            className="grid size-8 shrink-0 place-items-center rounded-de-sm text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring"
          >
            <X className="size-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="primary" size="sm" className="flex-1" disabled={!latest} onClick={() => latest && previewVersion(latest.id)}>
            <Eye strokeWidth={1.75} aria-hidden="true" />
            {t("documents.explorer.panel.view")}
          </Button>
          <OrganizationPermissionGuard permission="documents.edit">
            <Button variant="secondary" size="sm" onClick={() => setUploadOpen(true)}>
              <Upload strokeWidth={1.75} aria-hidden="true" />
              {t("documents.explorer.panel.newVersion")}
            </Button>
          </OrganizationPermissionGuard>
          <Button
            variant="secondary"
            size="sm"
            aria-label={t("documents.explorer.panel.downloadCurrent")}
            disabled={!latest || download.isPending}
            onClick={async () => {
              if (!latest) return;
              const { url } = await download.mutateAsync(latest.storageFile.id);
              window.open(url, "_blank", "noopener,noreferrer");
            }}
          >
            {download.isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download strokeWidth={1.75} aria-hidden="true" />}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="sm" aria-label={t("documents.explorer.panel.moreActions")}>
                <MoreHorizontal strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 font-de-sans">
              {hasSigner && (
                <OrganizationPermissionGuard permission="document_signer.create_request">
                  <DropdownMenuItem onClick={() => setSignatureOpen(true)}>
                    <FileSignature className="mr-2 size-4" />
                    {t("documents.explorer.panel.requestSignature")}
                  </DropdownMenuItem>
                </OrganizationPermissionGuard>
              )}
              {hasWorkflows && (
                <OrganizationPermissionGuard permission="workflows.create">
                  <DropdownMenuItem
                    onClick={() => {
                      setApprovalVersionId("");
                      setApprovalOpen(true);
                    }}
                  >
                    <CheckCircle2 className="mr-2 size-4" />
                    {t("documents.explorer.panel.startApproval")}
                  </DropdownMenuItem>
                </OrganizationPermissionGuard>
              )}
              <OrganizationPermissionGuard permission="documents.edit">
                <DropdownMenuItem onClick={onEdit}>
                  <Pencil className="mr-2 size-4" />
                  {t("documents.explorer.actions.edit")}
                </DropdownMenuItem>
              </OrganizationPermissionGuard>
              <OrganizationPermissionGuard permission="documents.delete">
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onDelete} className="text-de-danger focus:text-de-danger">
                  <Trash2 className="mr-2 size-4" />
                  {t("documents.explorer.actions.delete")}
                </DropdownMenuItem>
              </OrganizationPermissionGuard>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Preview and the signatures tab depend on the version list. */}
        {versionsFailed && !versionsData && (
          <InlineError onRetry={retryVersions} retrying={isRetryingVersions}>
            {t("documents.explorer.panel.versionsError")}
          </InlineError>
        )}
      </div>

      <div role="tablist" aria-label={t("documents.explorer.panel.tabsLabel")} className="flex gap-5 border-b border-de-border px-5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`doc-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`doc-tabpanel-${t.id}`}
            onClick={() => setTab(t.id)}
            className={cn(
              "relative inline-flex items-center gap-1.5 pt-2.5 pb-3 text-sm font-medium text-de-ink-muted hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring",
              tab === t.id &&
                "text-de-ink after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-t-sm after:bg-de-brand"
            )}
          >
            {t.label}
            {t.count !== undefined && <span className="font-de-mono text-xs text-de-ink-subtle">{t.count}</span>}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id={`doc-tabpanel-${tab}`}
        aria-labelledby={`doc-tab-${tab}`}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        {tab === "details" && (
          <>
            <ImportantDatesSection selectedNode={node} orgId={orgId} />
            <OrganizationPermissionGuard permission="dates.view">
              <SuggestedDatesCard documentId={node.id} organizationId={orgId} />
            </OrganizationPermissionGuard>

            <PanelSection
              title={t("documents.explorer.panel.access")}
              action={
                <OrganizationPermissionGuard permission="documents.edit">
                  <SectionAction onClick={() => setDepartmentsOpen(true)}>{t("documents.explorer.panel.manage")}</SectionAction>
                </OrganizationPermissionGuard>
              }
            >
              {node.departments.length > 0 ? (
                <>
                  <div className="flex flex-wrap gap-1.5">
                    {node.departments.map((d) => (
                      <span key={d.id} className="inline-flex h-[22px] items-center rounded-de-sm bg-de-surface-sunken px-2 text-xs font-medium text-de-ink-muted">
                        {d.name}
                      </span>
                    ))}
                  </div>
                  <p className="m-0 text-xs leading-4 text-de-ink-muted">{t("documents.explorer.panel.accessRestricted")}</p>
                </>
              ) : (
                <p className="m-0 text-[13px] text-de-ink-muted">{t("documents.explorer.panel.accessAll")}</p>
              )}
            </PanelSection>

            <DocumentTypesSection selectedNode={node} orgId={orgId} />

            <PanelSection title={t("documents.explorer.panel.info")}>
              <dl className="m-0 grid grid-cols-[110px_1fr] gap-x-3 gap-y-2.5 text-[13px] leading-[18px]">
                {node.description && (
                  <>
                    <dt className="text-de-ink-muted">{t("documents.explorer.panel.description")}</dt>
                    <dd className="m-0 min-w-0 break-words">{node.description}</dd>
                  </>
                )}
                <dt className="text-de-ink-muted">{t("documents.explorer.panel.createdBy")}</dt>
                <dd className="m-0 min-w-0 break-words">
                  {contentCreatorName(node.createdBy)}
                </dd>
                <dt className="text-de-ink-muted">{t("documents.explorer.panel.createdAt")}</dt>
                <dd className="m-0 tabular-nums">{format(new Date(node.createdAt), "P", { locale: dateLocale })}</dd>
                <dt className="text-de-ink-muted">{t("documents.explorer.panel.updatedAt")}</dt>
                <dd className="m-0 tabular-nums">{updatedAt}</dd>
                {latest && (
                  <>
                    <dt className="text-de-ink-muted">{t("documents.explorer.panel.file")}</dt>
                    <dd className="m-0 min-w-0 font-de-mono text-xs break-all">{latest.storageFile.originalName}</dd>
                  </>
                )}
              </dl>
            </PanelSection>
          </>
        )}

        {tab === "versions" && (
          <VersionHistorySection
            selectedNode={node}
            orgId={orgId}
            currentUserId={currentUserId}
            onPreviewVersion={setPreview}
            onInitiateApproval={(versionId) => {
              setApprovalVersionId(versionId);
              setApprovalOpen(true);
            }}
          />
        )}

        {tab === "signatures" && (
          <SignatureSection
            selectedNode={node}
            orgId={orgId}
            versions={versions}
            currentUserId={currentUserId}
            onViewDocument={previewVersion}
          />
        )}
      </div>

      {preview && (
        <DocumentPreviewDialog
          open={!!preview}
          onOpenChange={(open) => !open && setPreview(null)}
          storageFileId={preview.storageFileId}
          mimeType={preview.mimeType}
          fileName={preview.fileName}
          versionId={preview.versionId}
          versionNumber={preview.versionNumber}
          orgId={orgId}
          documentId={node.id}
          documentName={node.name}
        />
      )}
      <UploadVersionDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        organizationId={orgId}
        documentId={node.id}
        documentName={node.name}
      />
      <AssignDepartmentsDialog
        open={departmentsOpen}
        onOpenChange={setDepartmentsOpen}
        organizationId={orgId}
        documentId={node.id}
        documentName={node.name}
        currentDepartmentIds={node.departments.map((d) => d.id)}
      />
      {hasWorkflows && (
        <InitiateApprovalDialog
          open={approvalOpen}
          onOpenChange={setApprovalOpen}
          organizationId={orgId}
          documentId={node.id}
          documentName={node.name}
          defaultVersionId={approvalVersionId}
        />
      )}
      {hasSigner && (
        <CreateSignatureRequestDialog
          open={signatureOpen}
          onOpenChange={setSignatureOpen}
          organizationId={orgId}
          documentId={node.id}
          versions={versions}
        />
      )}
    </aside>
  );
}
