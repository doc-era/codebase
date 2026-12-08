"use client";

import { Save } from "lucide-react";
import { Button, Panel, PanelHeader } from "@/components/de";
import { PermissionSelector } from "@/components/admin/PermissionSelector";

type Permission = {
  id: string;
  name: string;
  description: string;
  resource: string;
  action: string;
};

interface PermissionSetPermissionsTabProps {
  availablePermissions: Permission[];
  selectedPermissionIds: string[];
  originalPermissionIds: string[];
  onPermissionsChange: (permissionIds: string[]) => void;
  onSave: () => void;
  isSaving: boolean;
}

export function PermissionSetPermissionsTab({
  availablePermissions,
  selectedPermissionIds,
  originalPermissionIds,
  onPermissionsChange,
  onSave,
  isSaving,
}: PermissionSetPermissionsTabProps) {
  const hasUnsavedChanges =
    JSON.stringify([...selectedPermissionIds].sort()) !==
    JSON.stringify([...originalPermissionIds].sort());

  return (
    <Panel aria-label="Configurar permissões">
      <PanelHeader title="Configurar Permissões" description="Selecione as permissões que este conjunto deve ter" />
      <div className="flex flex-col gap-4 p-6">
        <PermissionSelector
          availablePermissions={availablePermissions}
          selectedPermissionIds={selectedPermissionIds}
          onChange={onPermissionsChange}
        />

        {hasUnsavedChanges && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-de-md bg-de-surface-sunken p-4">
            <p className="m-0">Você tem alterações não salvas nas permissões</p>
            <Button variant="primary" onClick={onSave} disabled={isSaving}>
              <Save strokeWidth={1.75} aria-hidden="true" />
              {isSaving ? "Salvando..." : "Salvar Permissões"}
            </Button>
          </div>
        )}
      </div>
    </Panel>
  );
}
