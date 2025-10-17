"use client";

import { ReactNode, useState } from "react";
import { AdminDashboardHeader } from "@/components/admin/admin-dashboard-header";
import { AdminDashboardSidebar } from "@/components/admin/admin-dashboard-sidebar";
import { Toaster } from "@/components/ui/sonner";
import { AdminPermissionsProvider } from "@/contexts/AdminPermissionsContext";

interface AdminDashboardLayoutProps {
  children: ReactNode;
}

export default function AdminDashboardLayout({
  children,
}: AdminDashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <AdminPermissionsProvider>
      <div className="min-h-screen bg-background">
        {/* Mobile sidebar overlay */}
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/50 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <AdminDashboardSidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        {/* Main content */}
        <div className="lg:pl-64">
          {/* Header */}
          <AdminDashboardHeader onMenuClick={() => setSidebarOpen(true)} />

          {/* Page content */}
          <main className="p-6">{children}</main>
        </div>

        {/* Toast notifications */}
        <Toaster />
      </div>
    </AdminPermissionsProvider>
  );
}
