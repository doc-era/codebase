"use client";

import { useOrganization } from "@/contexts/OrganizationContext";
import { useRouter } from "next/navigation";
import { useEffect, use, type CSSProperties } from "react";
import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { DashboardHeader } from "@/components/layout/DashboardHeader";
import { SubscriptionAccessProvider } from "@/components/providers/SubscriptionAccessProvider";

type Props = {
  children: React.ReactNode;
  params: Promise<{ orgId: string }>;
};

export default function OrganizationLayout({ children, params }: Props) {
  const { orgId } = use(params);
  const router = useRouter();
  const {
    isLoading: isOrganizationsLoading,
    organizations,
    setCurrentOrganization,
    currentOrganization,
  } = useOrganization();

  useEffect(() => {
    if (isOrganizationsLoading) {
      return;
    }

    if (!organizations || organizations.length === 0) {
      // No organizations loaded, redirect to login
      router.push("/auth/login");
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
  ]);

  // Show loading state while organizations are being set
  if (!currentOrganization || currentOrganization.id !== orgId) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="text-center">
          <div className="h-32 w-32 animate-spin rounded-full border-b-2 border-primary"></div>
          <p className="mt-4 text-muted-foreground">
            Carregando organização...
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
