"use client";

import { use, useState } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { Check, Clock, FileSignature, X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import { cn } from "@/lib/utils";
import { Badge, Panel, PanelEmpty, SkeletonLine } from "@/components/de";
import { SignaturesShell, Pager, chipClass } from "@/components/signatures/SignaturesShell";
import { FLOW_TYPE_INLINE, REQUEST_STATUS_LABEL, SIGNER_STATUS_LABEL, statusOf } from "@/components/signatures/status";
import { useSignatureRequestsQuery } from "@/hooks/api/signatures/use-signature-requests.query";
import { SignatureFlowType, SignatureRequestStatus, SignerStatus, type SignatureRequestListItem } from "@/types/signature";

type Props = { params: Promise<{ orgId: string }> };

const PAGE_SIZE = 20;
const FILTERS: { id: SignatureRequestStatus | "all"; label: MessageKey }[] = [
  { id: "all", label: "signing.sender.filters.all" },
  { id: SignatureRequestStatus.PENDING, label: REQUEST_STATUS_LABEL[SignatureRequestStatus.PENDING] },
  { id: SignatureRequestStatus.IN_PROGRESS, label: REQUEST_STATUS_LABEL[SignatureRequestStatus.IN_PROGRESS] },
  { id: SignatureRequestStatus.COMPLETED, label: "signing.sender.filters.completed" },
  { id: SignatureRequestStatus.CANCELLED, label: "signing.sender.filters.cancelled" },
];

/** Up to three signer names with a status mark each, then "+N". */
function Signers({ request }: { request: SignatureRequestListItem }) {
  const t = useTranslations();
  const signers = [...request.signers].sort((a, b) => a.order - b.order);
  const shown = signers.slice(0, 3);
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      {shown.map((s) => {
        const signed = s.status === SignerStatus.SIGNED;
        const declined = s.status === SignerStatus.DECLINED;
        const Icon = signed ? Check : declined ? X : Clock;
        return (
          <span
            key={s.id}
            className={cn(
              "inline-flex max-w-[180px] items-center gap-1",
              signed ? "text-de-success" : declined ? "text-de-danger" : "text-de-ink-muted"
            )}
            title={t("signing.sender.list.signerTitle", { name: s.name, status: t(SIGNER_STATUS_LABEL[s.status]) })}
          >
            <Icon className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{s.name}</span>
          </span>
        );
      })}
      {signers.length > shown.length && <span className="text-de-ink-subtle">+{signers.length - shown.length}</span>}
    </span>
  );
}

export default function SignatureRequestsPage({ params }: Props) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const { orgId } = use(params);
  const [status, setStatus] = useState<SignatureRequestStatus | "all">("all");
  const [page, setPage] = useState(1);

  const { data, isLoading, isError } = useSignatureRequestsQuery({
    organizationId: orgId,
    status: status === "all" ? undefined : status,
    page,
    limit: PAGE_SIZE,
  });
  const requests = data?.data ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <SignaturesShell orgId={orgId}>
      <Panel aria-label={t("signing.sender.list.panelAria")}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-de-border px-4 py-3">
          <div role="group" aria-label={t("signing.sender.list.filterAria")} className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={status === f.id}
                className={chipClass(status === f.id)}
                onClick={() => {
                  setStatus(f.id);
                  setPage(1);
                }}
              >
                {t(f.label)}
              </button>
            ))}
          </div>
          {!isLoading && !isError && (
            <span className="font-de-mono text-xs text-de-ink-muted">
              {t("signing.sender.list.count", { count: total })}
            </span>
          )}
        </div>

        {isError ? (
          <p role="alert" className="m-0 px-6 py-10 text-center text-de-danger">
            {t("signing.sender.list.loadError")}
          </p>
        ) : isLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true" aria-label={t("signing.sender.list.loading")}>
            {[0, 1, 2, 3].map((i) => (
              <SkeletonLine key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : requests.length === 0 ? (
          <PanelEmpty icon={<FileSignature strokeWidth={1.75} />} title={t("signing.sender.list.emptyTitle")}>
            {status === "all" ? t("signing.sender.list.emptyAll") : t("signing.sender.list.emptyFiltered")}
          </PanelEmpty>
        ) : (
          <ul className="m-0 list-none p-0">
            {requests.map((r) => {
              const st = statusOf(r.status, t);
              return (
                <li key={r.id} className="border-t border-de-border first:border-t-0">
                  <Link
                    href={`/dashboard/${orgId}/documents?itemId=${r.document.id}&itemType=document`}
                    className="flex flex-col gap-2 px-4 py-3 hover:bg-de-surface-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-de-focus-ring md:flex-row md:items-center md:gap-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="truncate font-medium">{r.document.name}</span>
                        <span className="font-de-mono text-xs text-de-ink-subtle">{t("signing.sender.list.versionShort", { number: r.version.versionNumber })}</span>
                      </div>
                      <p className="m-0 truncate text-xs leading-5 text-de-ink-subtle">
                        {(() => {
                          const name = `${r.requestedBy.firstName} ${r.requestedBy.lastName}`;
                          const when = formatDistanceToNow(new Date(r.createdAt), { addSuffix: true, locale: dateLocale });
                          return r.flowType === SignatureFlowType.SEQUENTIAL
                            ? t("signing.sender.list.byWhenFlow", { name, when, flow: t(FLOW_TYPE_INLINE[r.flowType]) })
                            : t("signing.sender.list.byWhen", { name, when });
                        })()}
                      </p>
                    </div>
                    <div className="min-w-0 md:w-[320px]">
                      <Signers request={r} />
                    </div>
                    <div className="flex shrink-0 items-center gap-2 md:w-[170px] md:justify-end">
                      <span className="font-de-mono text-xs text-de-ink-muted tabular-nums">
                        {r.signedCount}/{r.signersCount}
                      </span>
                      <Badge tone={st.tone}>{st.label}</Badge>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        <Pager page={page} totalPages={totalPages} onPage={setPage} />
      </Panel>
    </SignaturesShell>
  );
}
