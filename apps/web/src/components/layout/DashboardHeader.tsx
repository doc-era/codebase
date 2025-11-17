"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { NotificationDropdown } from "./NotificationDropdown";
import { ProfileModal } from "@/components/profile/ProfileModal";
import { DocumentSearchDialog } from "@/components/documents/search";
import { useOrganization } from "@/contexts/OrganizationContext";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";

export function DashboardHeader() {
  const router = useRouter();
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { currentOrganization } = useOrganization();
  const orgId = currentOrganization?.id;

  // Get user data from localStorage
  const userDataString =
    typeof window !== "undefined" ? localStorage.getItem("user") : null;
  const userData = userDataString ? JSON.parse(userDataString) : null;

  const userName = userData
    ? `${userData.firstName} ${userData.lastName}`
    : "User";
  const userEmail = userData?.email || "";
  const userInitials = userData
    ? `${userData.firstName[0]}${userData.lastName[0]}`.toUpperCase()
    : "U";

  const handleLogout = () => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("user");
    localStorage.removeItem("currentOrgId");
    router.push("/auth/login");
  };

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
    <header className="sticky top-0 z-50 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80 shadow-sm">
      <div className="flex items-center justify-between gap-4 sm:gap-6 px-3 sm:px-4 md:px-6 py-2.5 sm:py-3">
        <div className="flex items-center gap-3 sm:gap-4">
          <SidebarTrigger className="[&_svg]:!size-5 transition-all duration-200 hover:bg-muted/50 rounded-md p-1" />
          <Separator orientation="vertical" className="h-5 sm:h-6" />
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Search Button */}
          {orgId && (
            <OrganizationPermissionGuard permission="documents.view">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setSearchOpen(true)}
                    className="h-9 w-9 sm:h-10 sm:w-10 transition-all duration-200 hover:bg-muted/50 hover:text-primary"
                  >
                    <Search className="h-4 w-4 sm:h-5 sm:w-5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent
                  side="bottom"
                  className="flex items-center gap-2"
                >
                  <span>Buscar documentos</span>
                  <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100">
                    <span className="text-xs">⌘</span>K
                  </kbd>
                </TooltipContent>
              </Tooltip>
            </OrganizationPermissionGuard>
          )}

          <NotificationDropdown />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-9 w-9 sm:h-10 sm:w-10 transition-all duration-200 hover:bg-muted/50"
              >
                <Avatar className="h-9 w-9 sm:h-10 sm:w-10 rounded-md ring-2 ring-transparent transition-all duration-200 hover:ring-primary/20">
                  <AvatarFallback className="rounded-md text-xs sm:text-sm font-medium">
                    {userInitials}
                  </AvatarFallback>
                </Avatar>
              </Button>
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
                <span>Perfil</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={handleLogout}
                className="cursor-pointer text-destructive focus:text-destructive"
              >
                <LogOut className="mr-2 h-4 w-4" />
                <span>Sair</span>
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
