"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { LogOut, User, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { NotificationDropdown } from "./NotificationDropdown";
import { ProfileModal } from "@/components/profile/ProfileModal";
import { DocumentSearchDialog } from "@/components/documents/search";
import { useOrganization } from "@/contexts/OrganizationContext";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import {
  getUserDisplayName,
  getUserInitials,
  useCurrentUser,
} from "@/hooks/use-current-user";
import { logout } from "@/lib/session";

// Keyboard shortcut label, not translatable text.
const SEARCH_SHORTCUT = "⌘ K";

export function DashboardHeader() {
  const t = useTranslations();
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { currentOrganization } = useOrganization();
  const orgId = currentOrganization?.id;

  const currentUser = useCurrentUser();
  const userName = getUserDisplayName(currentUser) || t("org.shell.header.defaultUserName");
  const userEmail = currentUser?.email || "";
  const userInitials = getUserInitials(currentUser);

  const handleLogout = () => logout();

  // Keyboard shortcut for search (Cmd/Ctrl + K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        if (orgId) {
          setSearchOpen(true);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [orgId]);

  return (
    <header className="sticky top-0 z-50 border-b border-de-border bg-de-surface font-de-sans">
      <div className="flex h-14 items-center gap-3 px-3 sm:px-8">
        <SidebarTrigger
          aria-label={t("org.shell.header.toggleMenu")}
          className="size-9 rounded-de-md text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink [&_svg]:!size-5"
        />

        {orgId && (
          <OrganizationPermissionGuard permission="documents.view">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden h-9 w-full max-w-[440px] items-center gap-2.5 rounded-de-md border border-de-border-strong bg-de-surface px-3 text-sm text-de-ink-subtle transition-colors hover:border-de-ink-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring sm:flex"
            >
              <Search className="size-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span className="flex-1 truncate text-left">{t("org.shell.header.searchDocuments")}</span>
              <kbd className="rounded-de-xs border border-de-border px-1.5 font-de-mono text-[11px] leading-4 font-medium text-de-ink-subtle">
                {SEARCH_SHORTCUT}
              </kbd>
            </button>
          </OrganizationPermissionGuard>
        )}

        <div className="ml-auto flex items-center gap-1.5">
          {orgId && (
            <OrganizationPermissionGuard permission="documents.view">
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("org.shell.header.searchDocuments")}
                onClick={() => setSearchOpen(true)}
                className="size-9 rounded-de-md text-de-ink-muted hover:bg-de-surface-hover hover:text-de-ink sm:hidden"
              >
                <Search className="size-5" strokeWidth={1.75} />
              </Button>
            </OrganizationPermissionGuard>
          )}

          <NotificationDropdown />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={t("org.shell.header.accountOf", { name: userName })}
                className="grid size-9 place-items-center rounded-full bg-de-brand-soft text-[13px] font-semibold text-de-brand-ink transition-shadow hover:ring-2 hover:ring-de-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-de-focus-ring"
              >
                {userInitials}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="w-56 shadow-lg"
              align="end"
              forceMount
            >
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none">{userName}</p>
                  <p className="text-xs leading-none text-muted-foreground">
                    {userEmail}
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => setProfileModalOpen(true)}
                className="cursor-pointer"
              >
                <User className="mr-2 h-4 w-4" />
                <span>{t("org.shell.header.profile")}</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleLogout}
                className="cursor-pointer text-destructive focus:text-destructive"
              >
                <LogOut className="mr-2 h-4 w-4" />
                <span>{t("org.shell.header.logout")}</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <ProfileModal
        open={profileModalOpen}
        onOpenChange={setProfileModalOpen}
      />

      {orgId && (
        <DocumentSearchDialog
          open={searchOpen}
          onOpenChange={setSearchOpen}
          organizationId={orgId}
        />
      )}
    </header>
  );
}
