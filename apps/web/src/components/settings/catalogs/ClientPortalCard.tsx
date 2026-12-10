"use client";

import { Callout, InlineError, Panel, PanelHeader } from "@/components/de";
import { Switch } from "@/components/ui/switch";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useCustomerSettingsQuery } from "@/hooks/api/customers/use-customer-settings.query";
import { useUpdateCustomerSettingsMutation } from "@/hooks/api/customers/use-update-customer-settings.mutation";
import { buildPortalUrl } from "@/lib/portal-url";

/** Turns the client portal on or off. It needs the client folders, so it is off (and locked) without them. */
export function ClientPortalCard({ orgId }: { orgId: string }) {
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
    <Panel id="client-portal" aria-label="Portal do cliente">
      <PanelHeader
        title="Portal do cliente"
        description="Seus clientes acessam os documentos que você compartilhar com eles, em um endereço próprio."
      />
      <div className="flex flex-col gap-3 px-4 py-4">
        {isError ? (
          <InlineError onRetry={() => refetch()} retrying={isRefetching}>
            Não foi possível carregar a configuração.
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
                Portal do cliente
              </label>
            </div>
            {settings && !foldersEnabled && (
              <p className="m-0 text-[13px] text-de-ink-muted">
                Ative as pastas de clientes para usar o portal.
              </p>
            )}
            {portalEnabled && portalUrl && (
              <p className="m-0 text-[13px] text-de-ink-muted">
                Endereço do portal:{" "}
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
                Desativar as pastas de clientes também desativa o portal.
              </Callout>
            )}
          </>
        )}
      </div>
    </Panel>
  );
}
