"use client";

import { useOrganization } from "@/contexts/OrganizationContext";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, use, type CSSProperties } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { SubscriptionAccessProvider } from "@/components/providers/SubscriptionAccessProvider";
import { Button } from "@/components/ui/button";
import { hasUserSession } from "@/lib/session";

type Props = {
  children: React.ReactNode;
  params: Promise<{ orgId: string }>;
};

export default function OrganizationLayout({ children, params }: Props) {
  const { orgId } = use(params);
  const t = useTranslations();
  const router = useRouter();
  const {
    isLoading: isOrganizationsLoading,
    isError: isOrganizationsError,
    refetch: refetchOrganizations,
    organizations,
    setCurrentOrganization,
    currentOrganization,
  } = useOrganization();

  useEffect(() => {
    // A failed request (e.g. network error) is not a logged-out session: show
    // the error below instead of sending the user to login. A 401 is handled
    // by the API client, which logs out.
    if (isOrganizationsLoading || isOrganizationsError) {
      return;
    }

    if (!organizations || organizations.length === 0) {
      // Logged out: login. Logged in without organizations: /dashboard says so.
      router.replace(hasUserSession() ? "/dashboard" : "/auth/login");
      return;
    }

    // Find organization by ID
    const org = organizations.find((o) => o.id === orgId);

    if (!org) {
      // Organization not found, redirect to first organization
      const firstOrg = organizations[0];
      router.push(`/dashboard/${firstOrg.id}`);
      return;
    }

    // Set current organization if different
    if (!currentOrganization || org.id !== currentOrganization.id) {
      setCurrentOrganization(org);
    }
  }, [
    orgId,
    organizations,
    currentOrganization,
    setCurrentOrganization,
    router,
    isOrganizationsLoading,
    isOrganizationsError,
  ]);

  if (isOrganizationsError) {
    return (
      <div className="flex h-screen items-center justify-center px-4">
        <div role="alert" className="max-w-sm text-center">
          <p className="font-medium text-foreground">
            {t("org.shell.loadError.title")}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("org.shell.loadError.hint")}
          </p>
          <Button className="mt-4" onClick={refetchOrganizations}>
            {t("org.shell.loadError.retry")}
          </Button>
        </div>
      </div>
    );
  }

  // Show loading state while organizations are being set
  if (!currentOrganization || currentOrganization.id !== orgId) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="h-32 w-32 animate-spin rounded-full border-b-2 border-primary"></div>
          <p className="mt-4 text-muted-foreground">
            {t("org.shell.loading")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <SubscriptionAccessProvider orgId={orgId}>
      <div className="de-shell flex min-h-dvh w-full bg-de-canvas">
        <SidebarProvider
          style={
            {
              "--sidebar-width": "15.5rem",
              "--sidebar-width-icon": "4rem",
            } as CSSProperties
          }
        >
          <AppSidebar orgId={orgId} />
          <div className="flex min-w-0 flex-1 flex-col bg-de-canvas">
            <DashboardHeader />
            <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pt-7 pb-12 sm:px-8">
              {children}
            </main>
          </div>
        </SidebarProvider>
      </div>
    </SubscriptionAccessProvider>
  );
}
