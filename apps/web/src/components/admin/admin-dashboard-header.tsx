"use client";

import { useState } from "react";
import { Menu, Bell } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAdminLogoutMutation } from "@/hooks/api/admin/logout.mutation";
import { useCurrentAdmin } from "@/hooks/use-current-admin";
import { AdminProfileModal } from "./AdminProfileModal";

interface AdminDashboardHeaderProps {
  onMenuClick: () => void;
}

const headerIconButtonClass =
  "grid size-9 place-items-center rounded-de-md text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring [&_svg]:size-5";

export function AdminDashboardHeader({
  onMenuClick,
}: AdminDashboardHeaderProps) {
  const admin = useCurrentAdmin();
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const logoutMutation = useAdminLogoutMutation();

  const handleLogout = () => {
    logoutMutation.mutate();
  };

  const getAdminInitials = () => {
    if (!admin) return "A";
    return `${admin.firstName?.[0] || ""}${admin.lastName?.[0] || ""}`.toUpperCase();
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-de-border bg-de-surface px-3 font-de-sans sm:px-8">
      {/* Mobile menu button */}
      <button type="button" className={`${headerIconButtonClass} lg:hidden`} onClick={onMenuClick}>
        <Menu strokeWidth={1.75} />
        <span className="sr-only">Abrir menu</span>
      </button>

      {/* Right side actions */}
      <div className="ml-auto flex items-center gap-1.5">
        {/* Notifications */}
        <button type="button" className={headerIconButtonClass}>
          <Bell strokeWidth={1.75} />
          <span className="sr-only">Notificações</span>
        </button>

        {/* Admin menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`Menu de ${admin?.firstName || "Admin"}`}
              className="grid size-9 place-items-center rounded-full bg-de-brand-soft text-[13px] font-semibold text-de-brand-ink transition-shadow hover:ring-2 hover:ring-de-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring"
            >
              {getAdminInitials()}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56 font-de-sans" align="end" forceMount>
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col gap-1">
                <p className="m-0 text-sm leading-none font-medium text-de-ink">
                  {admin?.firstName} {admin?.lastName}
                </p>
                <p className="m-0 text-xs leading-none text-de-ink-muted">
                  {admin?.email}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setProfileModalOpen(true)}>
              Perfil
            </DropdownMenuItem>
            <DropdownMenuItem>Configurações</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleLogout} className="text-de-danger focus:text-de-danger">
              Sair
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <AdminProfileModal
        open={profileModalOpen}
        onOpenChange={setProfileModalOpen}
      />
    </header>
  );
}
