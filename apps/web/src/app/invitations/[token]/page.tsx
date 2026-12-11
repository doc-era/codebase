"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { AxiosError } from "axios";
import { Building2, CheckCircle2, UserPlus, XCircle } from "lucide-react";
import { Button, buttonClass } from "@/components/de";
import { FactList, PublicCard, PublicShell } from "@/components/public/PublicShell";
import { SignatureLoadingState } from "@/components/external-signature";
import { useInvitationQuery } from "@/hooks/api/organizations/use-invitation.query";
import { useAcceptInvitationMutation } from "@/hooks/api/organizations/use-accept-invitation.mutation";
import { hasUserSession } from "@/lib/session";
import { PublicLanguageSwitcher } from "@/components/i18n/PublicLanguageSwitcher";
import { usePermissionSetName } from "@/lib/permission-sets";

type Props = {
  params: Promise<{ token: string }>;
};

export default function InvitationPage({ params }: Props) {
  const { token } = use(params);
  const t = useTranslations();
  const permissionSetName = usePermissionSetName();
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  const { data: invitation, isLoading, error } = useInvitationQuery(token);
  const acceptMutation = useAcceptInvitationMutation();

  useEffect(() => {
    // Read after mount: storage isn't available during server render.
    setIsAuthenticated(hasUserSession());
  }, []);

  const accept = () =>
    acceptMutation.mutate(token, {
      onSuccess: (data) => router.push(`/dashboard/${data.organization.id}`),
    });

  const acceptError = acceptMutation.error
    ? (acceptMutation.error as AxiosError<{ message: string }>)?.response?.data?.message || acceptMutation.error.message
    : null;

  const onlyAccount = invitation
    ? t.rich("auth.invitation.onlyAccount", {
        email: invitation.email,
        mail: (chunks) => <span className="break-all">{chunks}</span>,
      })
    : null;

  const loginLink = (
    <Link href="/auth/login" className={buttonClass({ variant: "secondary", size: "lg", className: "w-full" })}>
      {t("auth.invitation.goToLogin")}
    </Link>
  );

  return (
    <PublicShell label={t("auth.invitation.label")} actions={<PublicLanguageSwitcher />}>
      {isLoading || isAuthenticated === null ? (
        <SignatureLoadingState message={t("auth.invitation.checking")} />
      ) : error || !invitation ? (
        <PublicCard
          tone="danger"
          icon={<XCircle strokeWidth={1.75} />}
          title={t("auth.invitation.invalid.title")}
          description={t("auth.invitation.invalid.description")}
        >
          {loginLink}
        </PublicCard>
      ) : invitation.status !== "pending" ? (
        <PublicCard
          icon={invitation.status === "accepted" ? <CheckCircle2 strokeWidth={1.75} /> : <XCircle strokeWidth={1.75} />}
          tone={invitation.status === "accepted" ? "success" : "neutral"}
          title={invitation.status === "accepted" ? t("auth.invitation.accepted.title") : t("auth.invitation.cancelled.title")}
          description={
            invitation.status === "accepted"
              ? t("auth.invitation.accepted.description", { organization: invitation.organization.name })
              : t("auth.invitation.cancelled.description")
          }
        >
          {loginLink}
        </PublicCard>
      ) : invitation.isExpired ? (
        <PublicCard
          icon={<XCircle strokeWidth={1.75} />}
          tone="neutral"
          title={t("auth.invitation.expired.title")}
          description={t("auth.invitation.expired.description")}
        >
          {loginLink}
        </PublicCard>
      ) : (
        <PublicCard
          icon={<Building2 strokeWidth={1.75} />}
          title={t("auth.invitation.title", { organization: invitation.organization.name })}
          description={t("auth.invitation.description", {
            inviter: `${invitation.invitedBy.firstName} ${invitation.invitedBy.lastName}`,
          })}
        >
          <FactList
            items={[
              { label: t("auth.invitation.invitedEmail"), value: <span className="break-all">{invitation.email}</span> },
              { label: t("auth.invitation.access"), value: permissionSetName(invitation.permissionSet) },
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
              {acceptMutation.isPending ? t("auth.invitation.accepting") : t("auth.invitation.accept")}
            </Button>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="m-0 text-[13px] text-de-ink-muted">{t("auth.invitation.signInPrompt")}</p>
              <Link
                href={`/auth/register?invitation=${token}&email=${encodeURIComponent(invitation.email)}`}
                className={buttonClass({ variant: "primary", size: "lg", className: "w-full" })}
              >
                <UserPlus strokeWidth={1.75} aria-hidden="true" />
                {t("auth.invitation.createAccount")}
              </Link>
              <Link
                href={`/auth/login?redirect=${encodeURIComponent(`/invitations/${token}`)}`}
                className={buttonClass({ variant: "secondary", size: "lg", className: "w-full" })}
              >
                {t("auth.invitation.haveAccount")}
              </Link>
            </div>
          )}

          {isAuthenticated && (
            <p className="m-0 text-xs text-de-ink-subtle">
              {onlyAccount}
            </p>
          )}

          <p className="m-0 text-xs text-de-ink-subtle">{t("auth.invitation.ignore")}</p>
        </PublicCard>
      )}
    </PublicShell>
  );
}
