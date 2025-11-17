"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { InviteMemberDialog } from "./members/InviteMemberDialog";
import { PendingInvitations } from "./members/PendingInvitations";
import { MembersTable } from "./members/MembersTable";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useOrganizationPermissionsQuery } from "@/hooks/api/organizations/use-organization-permissions.query";

export function MembersSettings() {
  const { currentOrganization } = useOrganization();
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);

  const { data: permissionsData } = useOrganizationPermissionsQuery(
    currentOrganization?.id || "",
    !!currentOrganization
  );

  const hasInvitePermission = permissionsData?.some(
    (p) => p.name === "members.invite"
  );

  if (!currentOrganization) {
    return null;
  }

  return (
    <div className="space-y-6 @container min-w-0 overflow-x-hidden">
      {/* Header */}
      <div className="relative overflow-hidden rounded-lg border bg-gradient-to-br from-card via-card to-muted/20 p-4 sm:p-6 shadow-sm">
        {/* Gradiente sutil de fundo */}
        <div className="absolute inset-0 bg-gradient-to-r from-primary/5 via-transparent to-primary/5 opacity-50" />
        
        <div className="relative flex flex-col @[600px]:flex-row @[600px]:items-center @[600px]:justify-between gap-4 sm:gap-6">
          <div className="flex-1 min-w-0 space-y-1 sm:space-y-2">
            <h2 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight">
              <span className="bg-gradient-to-r from-foreground to-foreground/80 bg-clip-text text-transparent">
                Membros
              </span>
            </h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              Gerencie os membros da sua organização e suas funções
            </p>
          </div>
          {hasInvitePermission && (
            <Button
              onClick={() => setInviteDialogOpen(true)}
              className="w-full @[600px]:w-auto shadow-sm transition-all duration-200 hover:shadow-md"
            >
              <UserPlus className="mr-2 h-4 w-4" />
              <span className="hidden @[600px]:inline">Convidar Membro</span>
              <span className="@[600px]:hidden">Convidar</span>
            </Button>
          )}
        </div>
      </div>

      <Card variant="elevated">
        <CardHeader>
          <CardTitle className="text-base @[600px]:text-lg">
            Convites Pendentes
          </CardTitle>
          <CardDescription className="text-sm">
            Convites que foram enviados mas ainda não foram aceitos
          </CardDescription>
        </CardHeader>
        <CardContent className="p-3 @[600px]:p-6">
          <PendingInvitations orgId={currentOrganization.id} />
        </CardContent>
      </Card>

      <Card variant="elevated">
        <CardHeader>
          <CardTitle className="text-base @[600px]:text-lg">
            Membros Ativos
          </CardTitle>
          <CardDescription className="text-sm">
            Usuários que fazem parte desta organização
          </CardDescription>
        </CardHeader>
        <CardContent className="p-3 @[600px]:p-6">
          <MembersTable orgId={currentOrganization.id} />
        </CardContent>
      </Card>

      <InviteMemberDialog
        open={inviteDialogOpen}
        onOpenChange={setInviteDialogOpen}
        orgId={currentOrganization.id}
      />
    </div>
  );
}
