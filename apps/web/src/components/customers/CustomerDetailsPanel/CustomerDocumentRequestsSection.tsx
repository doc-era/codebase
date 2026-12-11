"use client";

import { useState } from "react";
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
import { BaseSectionProps } from "./types";

const STATUS: Record<DocumentRequestStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: "Aguardando envio", tone: "warning" },
  submitted: { label: "Enviado", tone: "info" },
  accepted: { label: "Aceito", tone: "success" },
  cancelled: { label: "Cancelado", tone: "neutral" },
};

const formatDueDate = (dueDate: string, locale: DateFnsLocale) => format(new Date(`${dueDate}T12:00:00`), "P", { locale });

interface CustomerDocumentRequestsSectionProps extends BaseSectionProps {
  orgId: string;
}

/** Documents asked of the client through the portal, and the ones they sent back for review. */
export function CustomerDocumentRequestsSection({ customer, orgId }: CustomerDocumentRequestsSectionProps) {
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
  const accessReason = accessFailed
    ? "Não foi possível verificar o acesso do cliente ao portal."
    : portalAccess && !hasAccess
      ? portalAccess.status === "invited"
        ? "O cliente foi convidado e ainda não ativou o acesso."
        : portalAccess.status === "disabled"
          ? "O acesso do cliente ao portal está desativado."
          : "O cliente ainda não tem acesso ao portal. Convide-o em Acesso ao portal."
      : null;
  const busy = cancelMutation.isPending || acceptMutation.isPending;

  return (
    <>
      <Panel aria-label="Solicitações de documentos">
        <PanelHeader
          title="Solicitações de documentos"
          actions={
            <Button size="sm" onClick={() => setCreateOpen(true)} disabled={!hasAccess} aria-describedby={accessReason ? "document-requests-access-reason" : undefined}>
              Solicitar documento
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
            title="Não foi possível carregar as solicitações"
            onRetry={refetch}
            retrying={isRefetching}
            className="py-6"
          />
        ) : !requests || requests.length === 0 ? (
          <PanelEmpty icon={<ClipboardList strokeWidth={1.75} />} title="Nenhuma solicitação">
            Peça ao cliente um documento e acompanhe o envio por aqui.
          </PanelEmpty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr>
                  <th className={thClass}>Título</th>
                  <th className={thClass}>Prazo</th>
                  <th className={thClass}>Status</th>
                  <th className={thClass}>
                    <span className="sr-only">Ações</span>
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
                          <div className="text-xs text-de-danger">Recusado: {request.rejectionReason}</div>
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
                        <Badge tone={status.tone}>{status.label}</Badge>
                      </td>
                      <td className={`${tdClass} h-auto py-2.5 text-right whitespace-nowrap`}>
                        {request.status === "submitted" && (
                          <div className="flex justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={`Ver arquivos de ${request.title}`}
                              aria-expanded={filesTarget === request.id}
                              onClick={() => setFilesTarget(filesTarget === request.id ? null : request.id)}
                            >
                              Ver arquivos
                            </Button>
                            <Button
                              size="sm"
                              variant="primary"
                              aria-label={`Aceitar ${request.title}`}
                              disabled={busy}
                              onClick={() => setConfirm({ kind: "accept", request })}
                            >
                              Aceitar
                            </Button>
                            <Button
                              size="sm"
                              aria-label={`Recusar ${request.title}`}
                              disabled={busy}
                              onClick={() => setRejectTarget(request)}
                            >
                              Recusar
                            </Button>
                          </div>
                        )}
                        {request.status === "pending" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Cancelar ${request.title}`}
                            disabled={busy}
                            onClick={() => setConfirm({ kind: "cancel", request })}
                          >
                            Cancelar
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
              {confirm?.kind === "accept" ? "Aceitar os arquivos enviados?" : "Cancelar esta solicitação?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.kind === "accept"
                ? "Os arquivos ficam na pasta do cliente e a solicitação é concluída."
                : "O cliente deixa de ver o pedido no portal."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              className={buttonClass({ variant: "primary" })}
              onClick={() => {
                if (!confirm) return;
                if (confirm.kind === "accept") acceptMutation.mutate(confirm.request.id);
                else cancelMutation.mutate(confirm.request.id);
              }}
            >
              {confirm?.kind === "accept" ? "Aceitar" : "Cancelar solicitação"}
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
