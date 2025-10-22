"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, User } from "lucide-react";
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
import { NotificationDropdown } from "./NotificationDropdown";
import { ProfileModal } from "@/components/profile/ProfileModal";

export function DashboardHeader() {
  const router = useRouter();
  const [profileModalOpen, setProfileModalOpen] = useState(false);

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
    localStorage.removeItem("organizations");
    localStorage.removeItem("currentOrganization");
    router.push("/auth/login");
  };

  return (
    <header className="sticky top-0 z-50 border-b bg-card">
      <div className="flex items-center justify-between gap-6 px-4 py-2 sm:px-6">
        <div className="flex items-center gap-4">
          <SidebarTrigger className="[&_svg]:!size-5" />
          <Separator orientation="vertical" className="h-4" />
        </div>

        <div className="flex items-center gap-1.5">
          <NotificationDropdown />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-9 w-9">
                <Avatar className="h-9 w-9 rounded-md">
                  <AvatarFallback className="rounded-md">
                    {userInitials}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" align="end" forceMount>
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none">{userName}</p>
                  <p className="text-xs leading-none text-muted-foreground">
                    {userEmail}
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => setProfileModalOpen(true)}>
                <User className="mr-2 h-4 w-4" />
                <span>Perfil</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout}>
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
    </header>
  );
}
