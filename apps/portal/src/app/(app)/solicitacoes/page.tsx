"use client";

import { ClipboardList } from "lucide-react";
import { useTranslations } from "next-intl";
import { RequestUpload } from "@/components/request-upload";
import { Skeleton } from "@/components/ui/skeleton";
import { usePortalFirm, usePortalFormat } from "@/i18n/use-portal-format";
import { usePortalRequests, type PortalRequest } from "@/hooks/use-portal-requests";

const TH = "px-4 py-2.5 text-left text-[11px] leading-4 font-semibold tracking-[0.06em] text-de-ink-muted uppercase whitespace-nowrap";

function StatusPill({ status }: { status: PortalRequest["status"] }) {
  const t = useTranslations();
  const accepted = status === "accepted";
  return (
    <span
      className={`inline-flex rounded-de-sm px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
        accepted ? "bg-de-success-soft text-de-success" : "bg-de-warning-soft text-de-warning"
      }`}
    >
      {accepted ? t("portal.requests.accepted") : t("portal.requests.inReview")}
    </span>
  );
}

export default function RequestsPage() {
  const t = useTranslations();
  const { formatInstantDay } = usePortalFormat();
  const firmArgs = usePortalFirm();
  const formatDate = (value: string | null) => (value ? formatInstantDay(value) : "");
  const { data, isLoading, isError } = usePortalRequests();
  const pending = data?.filter((r) => r.status === "pending") ?? [];
  const sent = data?.filter((r) => r.status !== "pending") ?? [];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex min-w-0 flex-col gap-2">
        <h1 className="m-0 font-de-display text-2xl leading-8 font-semibold tracking-[-0.005em]">{t("portal.requests.title")}</h1>
        <p className="m-0 text-sm text-de-ink-muted">{t("portal.requests.subtitle", firmArgs)}</p>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-40 w-full rounded-de-lg" />
          <Skeleton className="h-24 w-full rounded-de-lg" />
        </div>
      ) : isError ? (
        <p className="m-0 rounded-de-md bg-de-danger-soft px-4 py-3 text-sm text-de-ink">
          {t("portal.requests.loadError")}
        </p>
      ) : data && data.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-de-lg border border-de-border bg-de-surface px-6 py-12 text-center">
          <span aria-hidden="true" className="grid size-12 place-items-center rounded-de-lg bg-de-brand-soft text-de-brand-ink">
            <ClipboardList className="size-5" />
          </span>
          <h2 className="m-0 font-de-display text-[15px] leading-[22px] font-semibold">{t("portal.requests.emptyTitle")}</h2>
          <p className="m-0 max-w-[40ch] text-sm text-de-ink-muted">
            {t("portal.requests.emptyBody", firmArgs)}
          </p>
        </div>
      ) : (
        <>
          {pending.length > 0 && (
            <section aria-labelledby="aguardando" className="flex flex-col gap-3">
              <h2 id="aguardando" className="m-0 font-de-display text-[15px] leading-[22px] font-semibold">
                {t("portal.requests.pendingTitle")}
              </h2>
              {pending.map((request) => (
                <RequestUpload key={request.id} request={request} />
              ))}
            </section>
          )}
          {sent.length > 0 && (
            <section aria-labelledby="enviadas" className="flex flex-col gap-3">
              <h2 id="enviadas" className="m-0 font-de-display text-[15px] leading-[22px] font-semibold">
                {t("portal.requests.sentTitle")}
              </h2>
              <div className="min-w-0 overflow-x-auto rounded-de-lg border border-de-border bg-de-surface">
                <table className="w-full table-fixed border-collapse text-sm text-de-ink">
                  <thead className="border-b border-de-border bg-de-surface-sunken">
                    <tr>
                      <th scope="col" className={TH}>{t("portal.requests.colRequest")}</th>
                      <th scope="col" className={`${TH} hidden w-40 sm:table-cell`}>{t("portal.requests.colSentAt")}</th>
                      <th scope="col" className={`${TH} w-28 sm:w-32`}>{t("portal.requests.colStatus")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sent.map((r) => (
                      <tr key={r.id} className="border-b border-de-border last:border-0">
                        <td className="px-4 py-3">
                          <span className="flex min-w-0 flex-col">
                            <span className="truncate font-medium">{r.title}</span>
                            <span className="truncate text-xs text-de-ink-subtle">
                              {t("portal.requests.files", { count: r.files.length })}
                              <span className="sm:hidden"> · {formatDate(r.submittedAt)}</span>
                            </span>
                          </span>
                        </td>
                        <td className="hidden px-4 whitespace-nowrap text-de-ink-muted sm:table-cell">{formatDate(r.submittedAt)}</td>
                        <td className="px-4">
                          <StatusPill status={r.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {pending.length === 0 && sent.length > 0 && (
            <p className="m-0 text-sm text-de-ink-muted">{t("portal.requests.nonePending")}</p>
          )}
        </>
      )}
    </div>
  );
}
