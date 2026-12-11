"use client";

import { useEffect, useMemo, useState } from "react";
import { FileSignature, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import { cn } from "@/lib/utils";
import { signatureRefetchInterval, signedFileState } from "@/lib/signature-polling";
import { Button, InlineError, SkeletonLine } from "@/components/de";
import { SignatureRequestCard } from "./SignatureRequestCard";
import { CreateSignatureRequestDialog } from "./CreateSignatureRequestDialog";
import { OrganizationPermissionGuard } from "../../guards/OrganizationPermissionGuard";
import { useSignatureRequestsQuery } from "@/hooks/api/signatures/use-signature-requests.query";
import { useSignedDocumentVersionsQuery } from "@/hooks/api/signatures/use-signed-document-versions.query";
import { SignatureRequestStatus, SignedDocumentVersion } from "@/types/signature";

interface DocumentVersion {
  id: string;
  versionNumber: number;
  storageFile: {
    id: string;
    originalName: string;
    mimeType: string;
    size: number;
  };
}

interface SignatureRequestsSectionProps {
  documentId: string;
  organizationId: string;
  versions: DocumentVersion[];
  currentUserId: string;
  onViewDocument?: (versionId: string) => void;
}

type Filter = "all" | "active" | "completed" | "cancelled";

const FILTERS: { id: Filter; label: MessageKey; empty: MessageKey }[] = [
  { id: "all", label: "signing.sender.filters.all", empty: "signing.sender.section.empty.all" },
  { id: "active", label: "signing.sender.filters.active", empty: "signing.sender.section.empty.active" },
  { id: "completed", label: "signing.sender.filters.completed", empty: "signing.sender.section.empty.completed" },
  { id: "cancelled", label: "signing.sender.filters.cancelled", empty: "signing.sender.section.empty.cancelled" },
];

const isActive = (s: SignatureRequestStatus) =>
  s === SignatureRequestStatus.PENDING || s === SignatureRequestStatus.IN_PROGRESS;

function matches(filter: Filter, status: SignatureRequestStatus) {
  if (filter === "active") return isActive(status);
  if (filter === "completed") return status === SignatureRequestStatus.COMPLETED;
  if (filter === "cancelled") return status === SignatureRequestStatus.CANCELLED;
  return true;
}

export function SignatureRequestsSection({
  documentId,
  organizationId,
  versions,
  currentUserId,
  onViewDocument,
}: SignatureRequestsSectionProps) {
  const t = useTranslations();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");

  const [refetchInterval, setRefetchInterval] = useState<number | false>(false);

  const { data, isLoading, isError, refetch, isRefetching, dataUpdatedAt } = useSignatureRequestsQuery({
    organizationId,
    documentId,
    refetchInterval,
  });
  const {
    data: signedVersionsData,
    isLoading: isLoadingSignedVersions,
    isError: signedVersionsFailed,
    refetch: refetchSignedVersions,
    isRefetching: isRefetchingSignedVersions,
    dataUpdatedAt: signedVersionsUpdatedAt,
  } = useSignedDocumentVersionsQuery({ organizationId, documentId, refetchInterval });

  const requests = useMemo(() => data?.data || [], [data]);

  const signedVersionsMap = useMemo(() => {
    const map = new Map<string, SignedDocumentVersion>();
    (signedVersionsData?.data || []).forEach((v: SignedDocumentVersion) => map.set(v.signatureRequestId, v));
    return map;
  }, [signedVersionsData]);

  // Re-evaluated after every fetch, because the pace also depends on elapsed time.
  useEffect(() => {
    setRefetchInterval(signatureRefetchInterval(requests, signedVersionsMap, Date.now()));
  }, [requests, signedVersionsMap, dataUpdatedAt, signedVersionsUpdatedAt]);

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: requests.length, active: 0, completed: 0, cancelled: 0 };
    requests.forEach((r) => {
      (["active", "completed", "cancelled"] as const).forEach((f) => {
        if (matches(f, r.status)) c[f] += 1;
      });
    });
    return c;
  }, [requests]);

  const visible = requests.filter((r) => matches(filter, r.status));
  const loading = isLoading || isLoadingSignedVersions;
  const canCreate = versions.length > 0;

  return (
    <section className="flex flex-col gap-3 px-5 py-4 font-de-sans text-sm text-de-ink">
      <div className="flex items-center justify-between gap-3">
        <h3 className="m-0 text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase">
          {t("signing.sender.section.title")}
        </h3>
        <OrganizationPermissionGuard permission="document_signer.create_request">
          <Button size="sm" variant="secondary" onClick={() => setCreateDialogOpen(true)} disabled={!canCreate}>
            <Plus strokeWidth={1.75} aria-hidden="true" />
            {t("signing.sender.section.new")}
          </Button>
        </OrganizationPermissionGuard>
      </div>

      {loading ? (
        <div className="flex flex-col gap-2" aria-busy="true" aria-label={t("signing.sender.section.loading")}>
          <SkeletonLine className="h-24 w-full" />
          <SkeletonLine className="h-24 w-full" />
        </div>
      ) : isError && !data ? (
        <InlineError onRetry={refetch} retrying={isRefetching}>
          {t("signing.sender.section.loadError")}
        </InlineError>
      ) : requests.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-de-md border border-dashed border-de-border-strong px-4 py-8 text-center">
          <FileSignature className="size-5 text-de-ink-subtle" strokeWidth={1.75} aria-hidden="true" />
          <p className="m-0 max-w-[32ch] text-de-ink-muted">
            {t("signing.sender.section.emptyHint")}
          </p>
          <OrganizationPermissionGuard permission="document_signer.create_request">
            <Button size="sm" variant="primary" onClick={() => setCreateDialogOpen(true)} disabled={!canCreate}>
              <Plus strokeWidth={1.75} aria-hidden="true" />
              {t("signing.sender.section.requestSignatures")}
            </Button>
          </OrganizationPermissionGuard>
        </div>
      ) : (
        <>
          {signedVersionsFailed && !signedVersionsData && (
            <InlineError onRetry={refetchSignedVersions} retrying={isRefetchingSignedVersions}>
              {t("signing.sender.section.signedLoadError")}
            </InlineError>
          )}

          {/* Filters only earn their space once there is more than one request. */}
          {requests.length > 1 && (
            <div role="group" aria-label={t("signing.sender.section.filtersAria")} className="flex flex-wrap gap-1.5">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-de-focus-ring",
                    filter === f.id
                      ? "border-de-brand bg-de-brand-soft text-de-brand-ink"
                      : "border-de-border text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink"
                  )}
                >
                  {t(f.label)}
                  <span className="tabular-nums opacity-75">{counts[f.id]}</span>
                </button>
              ))}
            </div>
          )}

          {visible.length === 0 ? (
            <p className="m-0 py-6 text-center text-de-ink-muted">{t(FILTERS.find((f) => f.id === filter)?.empty ?? "signing.sender.section.empty.all")}</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {visible.map((request) => (
                <li key={request.id}>
                  <SignatureRequestCard
                    request={request}
                    currentUserId={currentUserId}
                    organizationId={organizationId}
                    onViewDocument={onViewDocument ? () => onViewDocument(request.documentVersionId) : undefined}
                    signedVersion={signedVersionsMap.get(request.id)}
                    signedFileState={signedFileState(request, signedVersionsMap.has(request.id), Date.now())}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      <CreateSignatureRequestDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        documentId={documentId}
        organizationId={organizationId}
        versions={versions}
      />
    </section>
  );
}
