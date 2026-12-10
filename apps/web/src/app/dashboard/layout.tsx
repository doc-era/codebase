"use client";

import { ReactNode } from "react";
import { OrganizationProvider } from "../../contexts/OrganizationContext";
import { ProfileLocaleSync } from "@/components/i18n/ProfileLocaleSync";

interface DashboardLayoutProps {
  children: ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <OrganizationProvider>
      <ProfileLocaleSync />
      <div className="min-h-screen bg-background">
        <div>{children}</div>
      </div>
    </OrganizationProvider>
  );
}
