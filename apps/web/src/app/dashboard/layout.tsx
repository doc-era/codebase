"use client";

import { ReactNode } from "react";
import { OrganizationProvider } from "../../contexts/OrganizationContext";

interface DashboardLayoutProps {
  children: ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <OrganizationProvider>
      <div className="min-h-screen bg-background">
        <div>{children}</div>
      </div>
    </OrganizationProvider>
  );
}
