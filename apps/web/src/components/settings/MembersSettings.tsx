"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Button, InlineError, PanelHeader } from "@/components/de";
import { InviteMemberDialog } from "./members/InviteMemberDialog";
import { PendingInvitations } from "./members/PendingInvitations";
import { MembersTable } from "./members/MembersTable";
import { LegacyPanel, SettingsHeader } from "./SettingsSection";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useOrganizationPermissionsQuery } from "@/hooks/api/organizations/use-organization-permissions.query";

export function MembersSettings() {
  const { currentOrganization } = useOrganization();
  const [inviteOpen, setInviteOpen] = useState(false);

  const {
    data: permissionsData,
    isError: permissionsFailed,
    refetch: retryPermissions,
    isRefetching: isRetryingPermissions,
  } = useOrganizationPermissionsQuery(currentOrganization?.id || "", !!currentOrganization);
  const canInvite = permissionsData?.some((p) => p.name === "members.invite");

  if (!currentOrganization) return null;

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <SettingsHeader
        title="Membros"
        description="Quem faz parte da organização e o que cada pessoa pode fazer. O acesso a documentos depende também do departamento."
        action={
          canInvite && (
            <Button variant="primary" onClick={() => setInviteOpen(true)}>
              <UserPlus strokeWidth={1.75} aria-hidden="true" />
              Convidar membro
            </Button>
          )
        }
      />

      {permissionsFailed && (
        <InlineError onRetry={retryPermissions} retrying={isRetryingPermissions}>
          Não foi possível carregar suas permissões. Algumas ações podem não aparecer.
        </InlineError>
      )}

      {/* MembersTable and PendingInvitations keep their logic (pagination, sorting,
          permission sheets); the .de-legacy panel restyles their chrome. */}
      <LegacyPanel>
        <PanelHeader size="sm" title="Membros ativos" className="bg-de-surface" />
        <div className="p-4">
          <MembersTable orgId={currentOrganization.id} />
        </div>
      </LegacyPanel>

      <LegacyPanel>
        <PanelHeader size="sm" title="Convites pendentes" description="Enviados e ainda não aceitos." className="bg-de-surface" />
        <div className="p-4">
          <PendingInvitations orgId={currentOrganization.id} />
        </div>
      </LegacyPanel>

      <InviteMemberDialog open={inviteOpen} onOpenChange={setInviteOpen} orgId={currentOrganization.id} />
    </div>
  );
}
