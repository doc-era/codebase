"use client";

import { use } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { ArrowLeft, ChevronRight, EyeOff, FileText } from "lucide-react";
import { Badge, Meter, Panel, PanelEmpty, SkeletonLine } from "@/components/de";
import { SignaturesShell } from "@/components/signatures/SignaturesShell";
import { REQUEST_STATUS_LABEL, statusOf } from "@/components/signatures/status";
import { useSignatureDateTime } from "@/components/signatures/useSignatureDateTime";
import { SignatureRequestStatus } from "@/types/signature";
import { useGetSignatureBatchQuery } from "@/hooks/api/signatures/use-get-signature-batch.query";
import { useOrganizationProducts } from "@/hooks/use-product";

type Props = { params: Promise<{ orgId: string; batchId: string }> };

const STATS: { key: "pending" | "inProgress" | "completed" | "cancelled" | "expired"; label: MessageKey }[] = [
  { key: "pending", label: REQUEST_STATUS_LABEL[SignatureRequestStatus.PENDING] },
  { key: "inProgress", label: REQUEST_STATUS_LABEL[SignatureRequestStatus.IN_PROGRESS] },
  { key: "completed", label: "signing.sender.filters.batchesCompleted" },
  { key: "cancelled", label: "signing.sender.filters.batchesCancelled" },
  { key: "expired", label: "signing.sender.filters.batchesExpired" },
];

export default function SignatureBatchDetailPage({ params }: Props) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const dateTime = useSignatureDateTime();
  const { orgId, batchId } = use(params);
  const { hasProduct } = useOrganizationProducts(orgId);
  const { data: batch, isLoading, isError } = useGetSignatureBatchQuery({
    organizationId: orgId,
    batchId,
    enabled: hasProduct("document-signer"),
  });

  const done = batch?.statistics.completed ?? 0;
  const total = batch?.totalDocuments ?? 0;
  const createdBy = batch
    ? t.rich("signing.sender.batch.createdBy", {
        name: `${batch.createdBy.firstName} ${batch.createdBy.lastName}`,
        date: dateTime(batch.createdAt),
        d: (chunks) => (
          <span title={formatDistanceToNow(new Date(batch.createdAt), { addSuffix: true, locale: dateLocale })}>
            {chunks}
          </span>
        ),
      })
    : null;
  const st = batch ? statusOf(batch.status, t) : null;

  return (
    <SignaturesShell orgId={orgId}>
      <div className="flex flex-col gap-4">
        <Link
          href={`/dashboard/${orgId}/signatures/batches`}
          className="inline-flex w-fit items-center gap-1.5 rounded-de-xs text-[13px] text-de-ink-muted hover:text-de-ink focus-visible:outline-2 focus-visible:outline-de-focus-ring"
        >
          <ArrowLeft className="size-4" strokeWidth={1.75} aria-hidden="true" />
          {t("signing.sender.batch.backToAll")}
        </Link>

        {isError ? (
          <Panel>
            <PanelEmpty icon={<FileText strokeWidth={1.75} />} title={t("signing.sender.batch.notFoundTitle")}>
              {t("signing.sender.batch.notFoundBody")}
            </PanelEmpty>
          </Panel>
        ) : isLoading || !batch ? (
          <div className="flex flex-col gap-3" aria-busy="true">
            <SkeletonLine className="h-24 w-full" />
            <SkeletonLine className="h-48 w-full" />
          </div>
        ) : (
          <>
            {/* Summary */}
            <Panel>
              <div className="flex flex-wrap items-start justify-between gap-4 px-5 py-4">
                <div className="flex min-w-0 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="m-0 font-de-display text-lg leading-[26px] font-semibold">
                      {t("signing.sender.batch.heading", { count: total })}
                    </h2>
                    {st && <Badge tone={st.tone}>{st.label}</Badge>}
                  </div>
                  <p className="m-0 text-[13px] text-de-ink-muted">
                    {createdBy}
                  </p>
                </div>
                <div className="flex w-full max-w-[260px] flex-col gap-1.5">
                  <Meter value={total ? (done / total) * 100 : 0} label={t("signing.sender.batches.progress", { done, total })} />
                  <span className="text-xs text-de-ink-muted tabular-nums">
                    {t("signing.sender.batches.progress", { done, total })}
                  </span>
                </div>
              </div>
              <dl className="m-0 grid grid-cols-2 border-t border-de-border sm:grid-cols-5">
                {STATS.map((s) => (
                  <div key={s.key} className="flex flex-col gap-0.5 border-de-border px-5 py-3 sm:border-l sm:first:border-l-0">
                    <dt className="text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase">
                      {t(s.label)}
                    </dt>
                    <dd className="m-0 font-de-display text-xl leading-7 font-semibold tabular-nums">
                      {batch.statistics[s.key]}
                    </dd>
                  </div>
                ))}
              </dl>
            </Panel>

            {/* Documents */}
            <Panel aria-label={t("signing.sender.batch.documentsAria")}>
              <div className="border-b border-de-border px-4 py-3">
                <h3 className="m-0 font-de-display text-base leading-6 font-semibold">{t("signing.sender.batch.documentsTitle")}</h3>
              </div>
              <ul className="m-0 list-none p-0">
                {batch.signatureRequests.map((r) => {
                  const rs = statusOf(r.status, t);
                  return (
                    <li key={r.id} className="border-t border-de-border first:border-t-0">
                      <Link
                        href={`/dashboard/${orgId}/documents?itemId=${r.documentId}&itemType=document`}
                        className="flex items-center gap-3 px-4 py-3 hover:bg-de-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-de-focus-ring"
                      >
                        <span
                          aria-hidden="true"
                          className="grid size-8 shrink-0 place-items-center rounded-de-sm bg-de-surface-sunken text-de-ink-muted"
                        >
                          <FileText className="size-4" strokeWidth={1.75} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="m-0 truncate font-medium">{r.documentName}</p>
                          <p className="m-0 text-xs leading-5 text-de-ink-subtle">{t("signing.sender.dialogs.versionNumber", { number: r.versionNumber })}</p>
                        </div>
                        <span className="font-de-mono text-xs text-de-ink-muted tabular-nums">
                          {r.signedCount}/{r.signersCount}
                        </span>
                        <Badge tone={rs.tone}>{rs.label}</Badge>
                        <ChevronRight className="size-4 shrink-0 text-de-ink-subtle" aria-hidden="true" />
                      </Link>
                    </li>
                  );
                })}
                {(batch.hiddenCount ?? 0) > 0 && (
                  <li className="flex items-center gap-2 border-t border-de-border px-4 py-3 text-xs text-de-ink-subtle">
                    <EyeOff className="size-4" strokeWidth={1.75} aria-hidden="true" />
                    {t("signing.sender.batch.hidden", { count: batch.hiddenCount ?? 0 })}
                  </li>
                )}
              </ul>
            </Panel>
          </>
        )}
      </div>
    </SignaturesShell>
  );
}
