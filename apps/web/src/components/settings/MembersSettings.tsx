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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Membros</h2>
          <p className="text-muted-foreground">
            Gerencie os membros da sua organização e suas funções
          </p>
        </div>
        {hasInvitePermission && (
          <Button onClick={() => setInviteDialogOpen(true)}>
            <UserPlus className="mr-2 h-4 w-4" />
            Convidar Membro
          </Button>
        )}
      </div>

      <Separator />

      <Card>
        <CardHeader>
          <CardTitle>Convites Pendentes</CardTitle>
          <CardDescription>
            Convites que foram enviados mas ainda não foram aceitos
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PendingInvitations orgId={currentOrganization.id} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Membros Ativos</CardTitle>
          <CardDescription>
            Usuários que fazem parte desta organização
          </CardDescription>
        </CardHeader>
        <CardContent>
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
