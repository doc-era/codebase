"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button, InlineError, Panel, PanelHeader } from "@/components/de";
import { FolderTemplateEditor } from "@/components/customers/FolderTemplateEditor";
import { FolderPicker } from "@/components/customers/FolderPicker";
import { Switch } from "@/components/ui/switch";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useCustomerSettingsQuery } from "@/hooks/api/customers/use-customer-settings.query";
import { useUpdateCustomerSettingsMutation } from "@/hooks/api/customers/use-update-customer-settings.mutation";
import { useApplyFolderTemplatesMutation } from "@/hooks/api/customers/use-apply-folder-templates.mutation";
import { useRebuildCustomerFoldersMutation } from "@/hooks/api/customers/use-rebuild-customer-folders.mutation";
import { useFolderTreeQuery } from "@/hooks/api/documents/use-folder-tree.query";

/** Whether each client gets its own folder, and under which folder those are created. */
export function CustomerFoldersCard({ orgId }: { orgId: string }) {
  const t = useTranslations();
  const { hasPermission } = useOrganization();
  const canEdit = hasPermission("settings.edit");

  const {
    data: settings,
    isError: settingsFailed,
    refetch: retrySettings,
    isRefetching: isRetryingSettings,
  } = useCustomerSettingsQuery(orgId);
  const {
    data: folderTree,
    isError: foldersFailed,
    refetch: retryFolders,
    isRefetching: isRetryingFolders,
  } = useFolderTreeQuery({ organizationId: orgId, enabled: canEdit });

  const updateMutation = useUpdateCustomerSettingsMutation(orgId);
  const rebuildMutation = useRebuildCustomerFoldersMutation(orgId);
  const applyMutation = useApplyFolderTemplatesMutation(orgId);

  // Edits stay local until saved; null means "no edit, show what is stored".
  const [draftEnabled, setDraftEnabled] = useState<boolean | null>(null);
  const [draftParentId, setDraftParentId] = useState<string | null>(null);
  const [draftTemplate, setDraftTemplate] = useState<string[] | null>(null);

  const storedEnabled = settings?.clientFoldersEnabled ?? false;
  const storedParentId = settings?.clientFoldersParentFolder?.id ?? null;
  const enabled = draftEnabled ?? storedEnabled;
  const parentId = draftParentId ?? storedParentId;
  const storedTemplate = settings?.clientFolderTemplate ?? [];
  const template = draftTemplate ?? storedTemplate;

  const templateChanged =
    template.length !== storedTemplate.length || template.some((name, i) => name !== storedTemplate[i]);
  const dirty = enabled !== storedEnabled || parentId !== storedParentId || templateChanged;
  const missingParent = enabled && !parentId;
  const parentChangedWhileOn = storedEnabled && enabled && parentId !== storedParentId;

  const handleSave = () => {
    updateMutation.mutate(
      { clientFoldersEnabled: enabled, clientFoldersParentFolderId: parentId, clientFolderTemplate: template },
      {
        onSuccess: () => {
          setDraftEnabled(null);
          setDraftParentId(null);
          setDraftTemplate(null);
        },
      }
    );
  };

  return (
    <Panel id="customer-folders" aria-label={t("workflows.catalogs.folders.title")}>
      <PanelHeader
        title={t("workflows.catalogs.folders.title")}
        description={t("workflows.catalogs.folders.description")}
      />
      <div className="flex flex-col gap-4 px-4 py-4">
        {settingsFailed ? (
          <InlineError onRetry={() => retrySettings()} retrying={isRetryingSettings}>
            {t("workflows.catalogs.folders.loadError")}
          </InlineError>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <Switch
                id="client-folders-enabled"
                checked={enabled}
                onCheckedChange={setDraftEnabled}
                disabled={!settings || !canEdit}
              />
              <label htmlFor="client-folders-enabled" className="text-sm font-medium">
                {t("workflows.catalogs.folders.enableLabel")}
              </label>
            </div>

            {enabled && (
              <div className="flex flex-col gap-2">
                <p className="text-[13px] font-medium">{t("workflows.catalogs.folders.parentLabel")}</p>
                {!canEdit ? (
                  <p className="text-[13px] text-de-ink-muted">
                    {settings?.clientFoldersParentFolder?.name ?? t("workflows.catalogs.folders.noParent")}
                  </p>
                ) : folderTree ? (
                  <div className="max-h-[200px] overflow-y-auto rounded-md border p-2">
                    <FolderPicker
                      nodes={folderTree}
                      selectedId={parentId ?? undefined}
                      onSelect={setDraftParentId}
                    />
                  </div>
                ) : foldersFailed ? (
                  <InlineError onRetry={() => retryFolders()} retrying={isRetryingFolders}>
                    {t("workflows.catalogs.folders.foldersError")}
                  </InlineError>
                ) : (
                  <p className="text-[13px] text-de-ink-muted">{t("workflows.catalogs.folders.foldersLoading")}</p>
                )}
                {parentChangedWhileOn && (
                  <p className="text-[13px] text-de-ink-muted">
                    {t("workflows.catalogs.folders.parentChanged")}
                  </p>
                )}
              </div>
            )}

            {enabled && (
              <div className="flex flex-col gap-2">
                <p className="text-[13px] font-medium">{t("workflows.catalogs.folders.templateLabel")}</p>
                <FolderTemplateEditor
                  id="client-folder-template"
                  value={template}
                  onChange={setDraftTemplate}
                  disabled={!canEdit}
                />
              </div>
            )}

            {canEdit && (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleSave}
                  disabled={!dirty || missingParent || updateMutation.isPending}
                >
                  {updateMutation.isPending ? t("workflows.catalogs.folders.saving") : t("workflows.catalogs.folders.save")}
                </Button>
                {storedEnabled && (
                  <Button
                    size="sm"
                    onClick={() => applyMutation.mutate()}
                    disabled={applyMutation.isPending || dirty}
                  >
                    {applyMutation.isPending ? t("workflows.catalogs.folders.applying") : t("workflows.catalogs.folders.apply")}
                  </Button>
                )}
                {storedEnabled && (
                  <Button
                    size="sm"
                    onClick={() => rebuildMutation.mutate()}
                    disabled={rebuildMutation.isPending || dirty}
                  >
                    {rebuildMutation.isPending ? t("workflows.catalogs.folders.rebuilding") : t("workflows.catalogs.folders.rebuild")}
                  </Button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </Panel>
  );
}
