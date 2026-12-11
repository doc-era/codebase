"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useCreateFirstOrganizationMutation } from "@/hooks/api/organizations/create-first-organization.mutation";
import {
  getCurrentOrgId,
  hasUserSession,
  logout,
  setCurrentOrgId,
} from "@/lib/session";
import { DocEraLogo } from "@/components/auth/DocEraLogo";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Entry point for links that don't know the organization (landing CTA on a
 * browser with no saved org, login for an account with no organization):
 * opens the saved organization, else the first one, else explains that the
 * account isn't in any organization and lets the user create one.
 */
export default function DashboardIndexPage() {
  const t = useTranslations();
  const router = useRouter();
  const user = useCurrentUser();
  const { organizations, isLoading, isError, refetch, setCurrentOrganization } =
    useOrganization();
  // Read storage after mount only: the server render has no session.
  const [hasSession, setHasSession] = useState<boolean | null>(null);

  useEffect(() => {
    setHasSession(hasUserSession());
  }, []);

  useEffect(() => {
    if (hasSession === false) {
      router.replace("/auth/login");
      return;
    }
    if (!hasSession || isLoading || isError || organizations.length === 0) {
      return;
    }
    const savedOrgId = getCurrentOrgId();
    const org =
      organizations.find((o) => o.id === savedOrgId) ?? organizations[0];
    setCurrentOrganization(org);
    router.replace(`/dashboard/${org.id}`);
    // setCurrentOrganization is recreated every render; the inputs above decide.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasSession, isLoading, isError, organizations, router]);

  if (hasSession && isError) {
    return (
      <div className="flex h-screen items-center justify-center px-4">
        <div role="alert" className="max-w-sm text-center">
          <p className="font-medium text-foreground">
            {t("common.dashboard.loadError")}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("common.dashboard.loadErrorHint")}
          </p>
          <Button className="mt-4" onClick={() => refetch()}>
            {t("common.dashboard.retry")}
          </Button>
        </div>
      </div>
    );
  }

  if (hasSession && !isLoading && user && organizations.length === 0) {
    return <NoOrganization email={user.email} />;
  }

  return (
    <div className="flex h-screen items-center justify-center">
      <Spinner className="size-8 text-muted-foreground" aria-label={t("common.dashboard.loading")} />
    </div>
  );
}

type ApiError = { response?: { data?: { message?: string } } };

function NoOrganization({ email }: { email: string }) {
  const t = useTranslations();
  const createOrganization = useCreateFirstOrganizationMutation();
  const [name, setName] = useState("");
  const [invalid, setInvalid] = useState(false);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2 || trimmed.length > 100) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    createOrganization.mutate(
      { name: trimmed },
      {
        // The page above opens it once the refetched list includes it.
        onSuccess: (org) => setCurrentOrgId(org.id),
      }
    );
  };

  // The API's message is already in the user's language.
  const apiError = createOrganization.isError
    ? ((createOrganization.error as ApiError).response?.data?.message ??
      t("common.dashboard.noOrganization.createError"))
    : null;

  return (
    <main className="flex min-h-dvh min-w-0 flex-col gap-8 bg-de-surface px-6 py-10 font-de-sans text-sm text-de-ink sm:px-[clamp(24px,5vw,72px)]">
      <DocEraLogo className="self-start" />
      <div className="flex flex-1 items-center justify-center">
        <div className="flex w-full max-w-[440px] flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">
              {t("common.dashboard.noOrganization.title")}
            </h1>
            <p className="text-de-ink-muted">
              {t("common.dashboard.noOrganization.create")}
            </p>
          </div>

          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="organization-name">
                {t("common.dashboard.noOrganization.nameLabel")}
              </Label>
              <Input
                id="organization-name"
                value={name}
                maxLength={100}
                autoComplete="organization"
                placeholder={t("common.dashboard.noOrganization.namePlaceholder")}
                aria-invalid={invalid}
                aria-describedby={invalid ? "organization-name-error" : undefined}
                onChange={(e) => setName(e.target.value)}
              />
              {invalid && (
                <p
                  id="organization-name-error"
                  className="text-xs font-medium text-de-danger"
                >
                  {t("common.dashboard.noOrganization.nameInvalid")}
                </p>
              )}
            </div>
            {apiError && (
              <p role="alert" className="text-sm text-de-danger">
                {apiError}
              </p>
            )}
            <Button type="submit" disabled={createOrganization.isPending}>
              {createOrganization.isPending ? (
                <>
                  <Spinner aria-hidden="true" />
                  {t("common.dashboard.noOrganization.submitting")}
                </>
              ) : (
                t("common.dashboard.noOrganization.submit")
              )}
            </Button>
          </form>

          <div className="flex flex-col gap-3 border-t border-de-border pt-5 text-[13px] leading-[18px] text-de-ink-muted">
            <p>{t("common.dashboard.noOrganization.invite", { email })}</p>
            <p>{t("common.dashboard.noOrganization.otherAccount")}</p>
            <Button
              variant="outline"
              className="self-start"
              onClick={() => logout()}
            >
              {t("common.dashboard.noOrganization.signOut")}
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}
