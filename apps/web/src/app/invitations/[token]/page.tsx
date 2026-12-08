"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AxiosError } from "axios";
import { Building2, CheckCircle2, UserPlus, XCircle } from "lucide-react";
import { Button, buttonClass } from "@/components/de";
import { FactList, PublicCard, PublicShell } from "@/components/public/PublicShell";
import { SignatureLoadingState } from "@/components/external-signature";
import { useInvitationQuery } from "@/hooks/api/organizations/use-invitation.query";
import { useAcceptInvitationMutation } from "@/hooks/api/organizations/use-accept-invitation.mutation";
import { getAccessToken } from "@/lib/session";

type Props = {
  params: Promise<{ token: string }>;
};

export default function InvitationPage({ params }: Props) {
  const { token } = use(params);
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  const { data: invitation, isLoading, error } = useInvitationQuery(token);
  const acceptMutation = useAcceptInvitationMutation();

  useEffect(() => {
    // Read after mount: storage isn't available during server render.
    setIsAuthenticated(!!getAccessToken());
  }, []);

  const accept = () =>
    acceptMutation.mutate(token, {
      onSuccess: (data) => router.push(`/dashboard/${data.organization.id}`),
    });

  const acceptError = acceptMutation.error
    ? (acceptMutation.error as AxiosError<{ message: string }>)?.response?.data?.message || acceptMutation.error.message
    : null;

  const loginLink = (
    <Link href="/auth/login" className={buttonClass({ variant: "secondary", size: "lg", className: "w-full" })}>
      Ir para o login
    </Link>
  );

  return (
    <PublicShell label="Convite">
      {isLoading || isAuthenticated === null ? (
        <SignatureLoadingState message="Conferindo o convite…" />
      ) : error || !invitation ? (
        <PublicCard
          tone="danger"
          icon={<XCircle strokeWidth={1.75} />}
          title="Este convite não é válido"
          description="Ele não existe ou o link está incompleto. Peça um novo convite a quem te convidou."
        >
          {loginLink}
        </PublicCard>
      ) : invitation.status !== "pending" ? (
        <PublicCard
          icon={invitation.status === "accepted" ? <CheckCircle2 strokeWidth={1.75} /> : <XCircle strokeWidth={1.75} />}
          tone={invitation.status === "accepted" ? "success" : "neutral"}
          title={invitation.status === "accepted" ? "Este convite já foi aceito" : "Este convite foi cancelado"}
          description={
            invitation.status === "accepted"
              ? `Entre com a sua conta para acessar ${invitation.organization.name}.`
              : "Se você ainda precisa de acesso, peça um novo convite a quem te convidou."
          }
        >
          {loginLink}
        </PublicCard>
      ) : invitation.isExpired ? (
        <PublicCard
          icon={<XCircle strokeWidth={1.75} />}
          tone="neutral"
          title="Este convite expirou"
          description="Convites valem por 7 dias. Peça um novo convite a quem te convidou."
        >
          {loginLink}
        </PublicCard>
      ) : (
        <PublicCard
          icon={<Building2 strokeWidth={1.75} />}
          title={`Entrar em ${invitation.organization.name}`}
          description={`${invitation.invitedBy.firstName} ${invitation.invitedBy.lastName} convidou você para a organização no Doc Era.`}
        >
          <FactList
            items={[
              { label: "Convite para", value: <span className="break-all">{invitation.email}</span> },
              { label: "Acesso", value: invitation.permissionSet.name },
            ]}
          />

          {acceptError && (
            <p role="alert" className="m-0 rounded-de-md bg-de-danger-soft px-3 py-2.5 text-[13px] text-de-danger">
              {acceptError}
            </p>
          )}

          {isAuthenticated ? (
            <Button variant="primary" size="lg" className="w-full" onClick={accept} disabled={acceptMutation.isPending}>
              <CheckCircle2 strokeWidth={1.75} aria-hidden="true" />
              {acceptMutation.isPending ? "Entrando…" : "Aceitar convite"}
            </Button>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="m-0 text-[13px] text-de-ink-muted">Para aceitar, crie uma conta ou entre com a sua.</p>
              <Link
                href={`/auth/register?invitation=${token}&email=${encodeURIComponent(invitation.email)}`}
                className={buttonClass({ variant: "primary", size: "lg", className: "w-full" })}
              >
                <UserPlus strokeWidth={1.75} aria-hidden="true" />
                Criar conta
              </Link>
              <Link
                href={`/auth/login?redirect=${encodeURIComponent(`/invitations/${token}`)}`}
                className={buttonClass({ variant: "secondary", size: "lg", className: "w-full" })}
              >
                Já tenho uma conta
              </Link>
            </div>
          )}

          {isAuthenticated && (
            <p className="m-0 text-xs text-de-ink-subtle">
              Só a conta de <span className="break-all">{invitation.email}</span> pode aceitar este convite.
            </p>
          )}

          <p className="m-0 text-xs text-de-ink-subtle">Não esperava este convite? Pode ignorar esta página.</p>
        </PublicCard>
      )}
    </PublicShell>
  );
}
