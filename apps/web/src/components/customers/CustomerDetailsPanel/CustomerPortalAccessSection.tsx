"use client";

import { useState } from "react";
import { format } from "date-fns";
import type { Locale as DateFnsLocale } from "date-fns";
import { useDateFnsLocale } from "@/i18n/date-locale";
import { Loader2 } from "lucide-react";
import { Badge, type BadgeTone, Button, Callout, Panel, PanelError, PanelHeader, SkeletonLine } from "@/components/de";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
import { Label } from "@/components/ui/label";
import { buttonClass } from "@/components/de";
import { useOrganization } from "@/contexts/OrganizationContext";
import {
  PortalAccessStatus,
  useCustomerPortalAccess,
} from "@/hooks/api/customers/use-customer-portal-access.query";
import { useInviteCustomerToPortal } from "@/hooks/api/customers/use-invite-customer-to-portal.mutation";
import { useResendPortalInvite } from "@/hooks/api/customers/use-resend-portal-invite.mutation";
import { useRevokePortalAccess } from "@/hooks/api/customers/use-revoke-portal-access.mutation";
import { cleanDocument, isValidCPF, maskDocument } from "@/lib/validators/document";
import { dialogClass, dialogTitleClass, inputClass, labelClass } from "../ui";
import { BaseSectionProps } from "./types";

const STATUS: Record<PortalAccessStatus, { label: string; tone: BadgeTone }> = {
  not_invited: { label: "Sem convite", tone: "neutral" },
  invited: { label: "Convite enviado", tone: "info" },
  active: { label: "Ativo", tone: "success" },
  disabled: { label: "Desativado", tone: "danger" },
};

const formatDate = (value: string | null, locale: DateFnsLocale) =>
  value ? format(new Date(value), "P HH:mm", { locale }) : null;

/** Whether the client's document is a CNPJ (14 digits), which needs a legal representative. */
const isCnpj = (document: string | null) => cleanDocument(document ?? "").length === 14;

export function CustomerPortalAccessSection({ customer, orgId }: BaseSectionProps) {
  const dateLocale = useDateFnsLocale();
  const { hasPermission } = useOrganization();
  const canManage = hasPermission("customers.portal_manage");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);

  const { data: access, isLoading, isError, refetch, isRefetching } = useCustomerPortalAccess(orgId, customer.id);
  const resendMutation = useResendPortalInvite(orgId, customer.id);
  const revokeMutation = useRevokePortalAccess(orgId, customer.id);

  const status = access?.status ?? "not_invited";
  const canInvite = status === "not_invited" || status === "disabled";
  const canResend = status === "invited";
  const canRevoke = status === "invited" || status === "active";

  return (
    <Panel aria-label="Acesso ao portal">
      <PanelHeader
        title="Acesso ao portal"
        size="sm"
        actions={access && <Badge tone={STATUS[status].tone}>{STATUS[status].label}</Badge>}
      />
      {isLoading ? (
        <div className="p-4" aria-busy="true">
          <SkeletonLine className="h-10 w-full" />
        </div>
      ) : isError || !access ? (
        <PanelError
          title="Não foi possível carregar o acesso"
          onRetry={refetch}
          retrying={isRefetching}
          className="py-6"
        />
      ) : (
        <div className="flex flex-col gap-3 px-5 py-4 text-[13px]">
          {access.email && (
            <dl className="m-0 grid grid-cols-[96px_minmax(0,1fr)] gap-x-3 gap-y-1.5">
              <dt className="text-de-ink-muted">E-mail</dt>
              <dd className="m-0 break-words">{access.email}</dd>
              {access.representativeName && (
                <>
                  <dt className="text-de-ink-muted">Representante</dt>
                  <dd className="m-0 break-words">{access.representativeName}</dd>
                </>
              )}
              {formatDate(access.invitedAt, dateLocale) && (
                <>
                  <dt className="text-de-ink-muted">Convidado em</dt>
                  <dd className="m-0">{formatDate(access.invitedAt, dateLocale)}</dd>
                </>
              )}
              {formatDate(access.activatedAt, dateLocale) && (
                <>
                  <dt className="text-de-ink-muted">Ativado em</dt>
                  <dd className="m-0">{formatDate(access.activatedAt, dateLocale)}</dd>
                </>
              )}
              {formatDate(access.lastLoginAt, dateLocale) && (
                <>
                  <dt className="text-de-ink-muted">Último acesso</dt>
                  <dd className="m-0">{formatDate(access.lastLoginAt, dateLocale)}</dd>
                </>
              )}
            </dl>
          )}
          {status === "not_invited" && (
            <p className="m-0 text-de-ink-muted">Este cliente ainda não foi convidado para o portal.</p>
          )}
          {canManage && canInvite && !customer.document && (
            <p className="m-0 text-de-ink-muted">Cadastre o CPF/CNPJ do cliente antes de convidar</p>
          )}
          {canManage && (
            <div className="flex flex-wrap gap-2">
              {canInvite && (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => setInviteOpen(true)}
                  disabled={!customer.document}
                >
                  Convidar
                </Button>
              )}
              {canResend && (
                <Button size="sm" onClick={() => resendMutation.mutate()} disabled={resendMutation.isPending}>
                  {resendMutation.isPending ? "Reenviando…" : "Reenviar convite"}
                </Button>
              )}
              {canRevoke && (
                <Button size="sm" variant="ghost" onClick={() => setRevokeOpen(true)}>
                  Revogar acesso
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {canManage && (
        <>
          <InviteDialog
            key={String(inviteOpen)}
            open={inviteOpen}
            onOpenChange={setInviteOpen}
            orgId={orgId}
            customerId={customer.id}
            defaultEmail={access?.email ?? customer.email ?? ""}
            defaultRepresentativeName={access?.representativeName ?? ""}
            requiresRepresentative={isCnpj(customer.document)}
          />
          <AlertDialog open={revokeOpen} onOpenChange={setRevokeOpen}>
            <AlertDialogContent className={dialogClass}>
              <AlertDialogHeader>
                <AlertDialogTitle className={dialogTitleClass}>Revogar acesso ao portal</AlertDialogTitle>
                <AlertDialogDescription>
                  {customer.name} deixará de acessar o portal. Você pode convidar o cliente novamente depois.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={revokeMutation.isPending}>Cancelar</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() => revokeMutation.mutate()}
                  disabled={revokeMutation.isPending}
                  className={buttonClass({ variant: "danger" })}
                >
                  {revokeMutation.isPending ? "Revogando…" : "Revogar acesso"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </Panel>
  );
}

function InviteDialog({
  open,
  onOpenChange,
  orgId,
  customerId,
  defaultEmail,
  defaultRepresentativeName,
  requiresRepresentative,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  orgId: string;
  customerId: string;
  defaultEmail: string;
  defaultRepresentativeName: string;
  requiresRepresentative: boolean;
}) {
  const [email, setEmail] = useState(defaultEmail);
  const [name, setName] = useState(defaultRepresentativeName);
  const [cpf, setCpf] = useState("");
  const inviteMutation = useInviteCustomerToPortal(orgId, customerId);

  const emailValid = /^\S+@\S+\.\S+$/.test(email.trim());
  const representativeValid = !requiresRepresentative || (name.trim().length > 0 && isValidCPF(cpf));
  const cpfInvalid = requiresRepresentative && cpf.length > 0 && !isValidCPF(cpf);

  const handleOpenChange = (next: boolean) => {
    if (inviteMutation.isPending) return;
    onOpenChange(next);
  };

  const handleSubmit = () => {
    inviteMutation.mutate(
      {
        email: email.trim(),
        ...(requiresRepresentative
          ? { representativeName: name.trim(), representativeCpf: cleanDocument(cpf) }
          : {}),
      },
      { onSuccess: () => onOpenChange(false) }
    );
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className={`${dialogClass} sm:max-w-[460px]`}>
        <DialogHeader>
          <DialogTitle className={dialogTitleClass}>Convidar para o portal</DialogTitle>
          <DialogDescription>
            O cliente recebe um e-mail para criar a senha e acessar os documentos compartilhados.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="portal-invite-email" className={labelClass}>E-mail</Label>
            <input
              id="portal-invite-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@exemplo.com"
              className={inputClass}
            />
          </div>
          {requiresRepresentative && (
            <>
              <Callout tone="info">
                Para clientes com CNPJ, informe o representante legal que acessará o portal.
              </Callout>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="portal-invite-rep-name" className={labelClass}>Nome do representante</Label>
                <input
                  id="portal-invite-rep-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={200}
                  className={inputClass}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="portal-invite-rep-cpf" className={labelClass}>CPF do representante</Label>
                <input
                  id="portal-invite-rep-cpf"
                  inputMode="numeric"
                  value={cpf}
                  onChange={(e) => setCpf(maskDocument(e.target.value))}
                  maxLength={14}
                  placeholder="000.000.000-00"
                  aria-invalid={cpfInvalid}
                  className={`${inputClass} font-de-mono`}
                />
                {cpfInvalid && (
                  <p className="m-0 text-xs font-medium text-de-danger">Confira o número: este CPF não é válido.</p>
                )}
              </div>
            </>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => handleOpenChange(false)} disabled={inviteMutation.isPending}>
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            disabled={!emailValid || !representativeValid || inviteMutation.isPending}
          >
            {inviteMutation.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
            {inviteMutation.isPending ? "Enviando…" : "Enviar convite"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
