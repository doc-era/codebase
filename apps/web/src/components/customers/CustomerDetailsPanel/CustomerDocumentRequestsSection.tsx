"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import { ClipboardList, ExternalLink } from "lucide-react";
import { format } from "date-fns";
import type { Locale as DateFnsLocale } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { Badge, Button, Panel, PanelEmpty, PanelError, PanelHeader, SkeletonLine } from "@/components/de";
import type { BadgeTone } from "@/components/de";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { buttonClass } from "@/components/de";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useCustomerPortalAccess } from "@/hooks/api/customers/use-customer-portal-access.query";
import {
  useCustomerDocumentRequests,
  type CustomerDocumentRequest,
  type DocumentRequestStatus,
} from "@/hooks/api/customers/use-customer-document-requests.query";
import {
  useAcceptDocumentRequest,
  useCancelDocumentRequest,
} from "@/hooks/api/customers/use-customer-document-request.mutations";
import { buildDocumentUrl } from "@/utils/buildDocumentUrl";
import { CreateDocumentRequestDialog } from "../CreateDocumentRequestDialog";
import { RejectDocumentRequestDialog } from "../RejectDocumentRequestDialog";
import { dialogClass, dialogTitleClass, tdClass, thClass } from "../ui";
import { portalGateReasonKey } from "./portal-gate";
import { BaseSectionProps } from "./types";

const STATUS: Record<DocumentRequestStatus, { label: MessageKey; tone: BadgeTone }> = {
  pending: { label: "customers.requests.status.pending", tone: "warning" },
  submitted: { label: "customers.requests.status.submitted", tone: "info" },
  accepted: { label: "customers.requests.status.accepted", tone: "success" },
  cancelled: { label: "customers.requests.status.cancelled", tone: "neutral" },
};

const formatDueDate = (dueDate: string, locale: DateFnsLocale) => format(new Date(`${dueDate}T12:00:00`), "P", { locale });

interface CustomerDocumentRequestsSectionProps extends BaseSectionProps {
  orgId: string;
}

/** Documents asked of the client through the portal, and the ones they sent back for review. */
export function CustomerDocumentRequestsSection({ customer, orgId }: CustomerDocumentRequestsSectionProps) {
  const t = useTranslations();
  const dateLocale = useDateFnsLocale();
  const { hasPermission } = useOrganization();
  const canShare = hasPermission("customers.portal_share");
  const [createOpen, setCreateOpen] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<CustomerDocumentRequest | null>(null);
  const [confirm, setConfirm] = useState<{ kind: "accept" | "cancel"; request: CustomerDocumentRequest } | null>(null);
  const [filesTarget, setFilesTarget] = useState<string | null>(null);

  const { data: portalAccess, isError: accessFailed } = useCustomerPortalAccess(orgId, customer.id, canShare);
  const { data: requests, isLoading, isError, refetch, isRefetching } = useCustomerDocumentRequests(
    orgId,
    customer.id,
    canShare
  );
  const cancelMutation = useCancelDocumentRequest(orgId, customer.id);
  const acceptMutation = useAcceptDocumentRequest(orgId, customer.id);

  if (!canShare) return null;

  const hasAccess = portalAccess?.status === "active";
  const accessReasonKey = portalGateReasonKey(portalAccess, accessFailed);
  const accessReason = accessReasonKey ? t(accessReasonKey) : null;
  const busy = cancelMutation.isPending || acceptMutation.isPending;

  return (
    <>
      <Panel aria-label={t("customers.requests.title")}>
        <PanelHeader
          title={t("customers.requests.title")}
          actions={
            <Button size="sm" onClick={() => setCreateOpen(true)} disabled={!hasAccess} aria-describedby={accessReason ? "document-requests-access-reason" : undefined}>
              {t("customers.requests.request")}
            </Button>
          }
        />
        {accessReason && (
          <p
            id="document-requests-access-reason"
            className="m-0 border-b border-de-border px-4 py-2.5 text-xs text-de-ink-muted"
          >
            {accessReason}
          </p>
        )}
        {isLoading ? (
          <div className="flex flex-col gap-3 p-4" aria-busy="true">
            <SkeletonLine className="h-10 w-full" />
            <SkeletonLine className="h-10 w-full" />
          </div>
        ) : isError ? (
          <PanelError
            title={t("customers.requests.loadError")}
            onRetry={refetch}
            retrying={isRefetching}
            className="py-6"
          />
        ) : !requests || requests.length === 0 ? (
          <PanelEmpty icon={<ClipboardList strokeWidth={1.75} />} title={t("customers.requests.emptyTitle")}>
            {t("customers.requests.emptyHint")}
          </PanelEmpty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={thClass}>{t("customers.requests.columns.title")}</th>
                  <th className={thClass}>{t("customers.requests.columns.due")}</th>
                  <th className={thClass}>{t("customers.requests.columns.status")}</th>
                  <th className={thClass}>
                    <span className="sr-only">{t("customers.requests.columns.actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => {
                  const status = STATUS[request.status];
                  return (
                    <tr key={request.id} className="align-top hover:bg-de-surface-hover">
                      <td className={`${tdClass} h-auto py-2.5`}>
                        <div className="font-medium">{request.title}</div>
                        {request.status === "pending" && request.rejectionReason && (
                          <div className="text-xs text-de-danger">{t("customers.requests.rejectedReason", { reason: request.rejectionReason })}</div>
                        )}
                        {filesTarget === request.id && (
                          <ul className="m-0 mt-1.5 list-none p-0">
                            {request.files.map((file) => (
                              <li key={file.documentId}>
                                <a
                                  href={buildDocumentUrl(orgId, file.documentId)}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-medium text-de-brand-ink hover:underline"
                                >
                                  {file.name}
                                  <ExternalLink className="size-3" aria-hidden="true" />
                                </a>
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td className={`${tdClass} h-auto py-2.5 whitespace-nowrap text-de-ink-muted`}>
                        {request.dueDate ? formatDueDate(request.dueDate, dateLocale) : "—"}
                      </td>
                      <td className={`${tdClass} h-auto py-2.5 whitespace-nowrap`}>
                        <Badge tone={status.tone}>{t(status.label)}</Badge>
                      </td>
                      <td className={`${tdClass} h-auto py-2.5 text-right whitespace-nowrap`}>
                        {request.status === "submitted" && (
                          <div className="flex justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={t("customers.requests.viewFilesAria", { title: request.title })}
                              aria-expanded={filesTarget === request.id}
                              onClick={() => setFilesTarget(filesTarget === request.id ? null : request.id)}
                            >
                              {t("customers.requests.viewFiles")}
                            </Button>
                            <Button
                              size="sm"
                              variant="primary"
                              aria-label={t("customers.requests.acceptAria", { title: request.title })}
                              disabled={busy}
                              onClick={() => setConfirm({ kind: "accept", request })}
                            >
                              {t("customers.requests.accept")}
                            </Button>
                            <Button
                              size="sm"
                              aria-label={t("customers.requests.rejectAria", { title: request.title })}
                              disabled={busy}
                              onClick={() => setRejectTarget(request)}
                            >
                              {t("customers.requests.reject")}
                            </Button>
                          </div>
                        )}
                        {request.status === "pending" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={t("customers.requests.cancelAria", { title: request.title })}
                            disabled={busy}
                            onClick={() => setConfirm({ kind: "cancel", request })}
                          >
                            {t("customers.requests.cancel")}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <CreateDocumentRequestDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        organizationId={orgId}
        customerId={customer.id}
        customerFolderId={customer.folderId}
      />

      <AlertDialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent className={dialogClass}>
          <AlertDialogHeader>
            <AlertDialogTitle className={dialogTitleClass}>
              {confirm?.kind === "accept" ? t("customers.requests.confirm.acceptTitle") : t("customers.requests.confirm.cancelTitle")}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "accept"
                ? t("customers.requests.confirm.acceptBody")
                : t("customers.requests.confirm.cancelBody")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("customers.requests.confirm.back")}</AlertDialogCancel>
            <AlertDialogAction
              className={buttonClass({ variant: "primary" })}
              onClick={() => {
                if (!confirm) return;
                if (confirm.kind === "accept") acceptMutation.mutate(confirm.request.id);
                else cancelMutation.mutate(confirm.request.id);
              }}
            >
              {confirm?.kind === "accept" ? t("customers.requests.confirm.acceptAction") : t("customers.requests.confirm.cancelAction")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {rejectTarget && (
        <RejectDocumentRequestDialog
          open
          onOpenChange={(open) => !open && setRejectTarget(null)}
          organizationId={orgId}
          customerId={customer.id}
          requestId={rejectTarget.id}
          requestTitle={rejectTarget.title}
        />
      )}
    </>
  );
}
