"use client";

import { useTranslations } from "next-intl";
import { Callout, InlineError, Panel, PanelHeader } from "@/components/de";
import { Switch } from "@/components/ui/switch";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useCustomerSettingsQuery } from "@/hooks/api/customers/use-customer-settings.query";
import { useUpdateCustomerSettingsMutation } from "@/hooks/api/customers/use-update-customer-settings.mutation";
import { buildPortalUrl } from "@/lib/portal-url";

/** Turns the client portal on or off. It needs the client folders, so it is off (and locked) without them. */
export function ClientPortalCard({ orgId }: { orgId: string }) {
  const t = useTranslations();
  const { currentOrganization, hasPermission } = useOrganization();
  const canEdit = hasPermission("settings.edit");

  const { data: settings, isError, refetch, isRefetching } = useCustomerSettingsQuery(orgId);
  const updateMutation = useUpdateCustomerSettingsMutation(orgId);

  const foldersEnabled = settings?.clientFoldersEnabled ?? false;
  const portalEnabled = settings?.portalEnabled ?? false;
  const portalUrl = currentOrganization?.slug ? buildPortalUrl(currentOrganization.slug) : null;

  const handleChange = (checked: boolean) => {
    if (!settings) return;
    updateMutation.mutate({
      clientFoldersEnabled: settings.clientFoldersEnabled,
      clientFoldersParentFolderId: settings.clientFoldersParentFolder?.id ?? null,
      portalEnabled: checked,
    });
  };

  return (
    <Panel id="client-portal" aria-label={t("workflows.catalogs.portal.title")}>
      <PanelHeader
        title={t("workflows.catalogs.portal.title")}
        description={t("workflows.catalogs.portal.description")}
      />
      <div className="flex flex-col gap-3 px-4 py-4">
        {isError ? (
          <InlineError onRetry={() => refetch()} retrying={isRefetching}>
            {t("workflows.catalogs.portal.loadError")}
          </InlineError>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <Switch
                id="client-portal-enabled"
                checked={portalEnabled}
                onCheckedChange={handleChange}
                disabled={!settings || !canEdit || !foldersEnabled || updateMutation.isPending}
              />
              <label htmlFor="client-portal-enabled" className="text-sm font-medium">
                {t("workflows.catalogs.portal.title")}
              </label>
            </div>
            {settings && !foldersEnabled && (
              <p className="m-0 text-[13px] text-de-ink-muted">
                {t("workflows.catalogs.portal.enableFolders")}
              </p>
            )}
            {portalEnabled && portalUrl && (
              <p className="m-0 text-[13px] text-de-ink-muted">
                {t("workflows.catalogs.portal.address")}{" "}
                <a
                  href={portalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-de-mono text-de-ink underline underline-offset-2"
                >
                  {portalUrl}
                </a>
              </p>
            )}
            {portalEnabled && (
              <Callout tone="info">
                {t("workflows.catalogs.portal.disableNote")}
              </Callout>
            )}
          </>
        )}
      </div>
    </Panel>
  );
}
