"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, InlineError, PanelHeader } from "@/components/de";
import { InviteMemberDialog } from "./members/InviteMemberDialog";
import { PendingInvitations } from "./members/PendingInvitations";
import { MembersTable } from "./members/MembersTable";
import { SettingsPanel, SettingsHeader } from "./SettingsSection";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useOrganizationPermissionsQuery } from "@/hooks/api/organizations/use-organization-permissions.query";

export function MembersSettings() {
  const t = useTranslations();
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
        title={t("org.members.title")}
        description={t("org.members.description")}
        action={
          canInvite && (
            <Button variant="primary" onClick={() => setInviteOpen(true)}>
              <UserPlus strokeWidth={1.75} aria-hidden="true" />
              {t("org.members.inviteButton")}
            </Button>
          )
        }
      />

      {permissionsFailed && (
        <InlineError onRetry={retryPermissions} retrying={isRetryingPermissions}>
          {t("org.members.permissionsLoadError")}
        </InlineError>
      )}

      <SettingsPanel>
        <PanelHeader size="sm" title={t("org.members.activeTitle")} className="bg-de-surface" />
        <div className="p-4">
          <MembersTable orgId={currentOrganization.id} />
        </div>
      </SettingsPanel>

      <SettingsPanel>
        <PanelHeader size="sm" title={t("org.members.pendingTitle")} description={t("org.members.pendingDescription")} className="bg-de-surface" />
        <div className="p-4">
          <PendingInvitations orgId={currentOrganization.id} />
        </div>
      </SettingsPanel>

      <InviteMemberDialog open={inviteOpen} onOpenChange={setInviteOpen} orgId={currentOrganization.id} />
    </div>
  );
}
