"use client";

import { Save } from "lucide-react";
import { Button, Panel, PanelHeader } from "@/components/de";
import { AdminSelector } from "@/components/admin/AdminSelector";

type Admin = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
};

interface PermissionSetAdminsTabProps {
  availableAdmins: Admin[];
  selectedAdminIds: string[];
  originalAdminIds: string[];
  onAdminsChange: (adminIds: string[]) => void;
  onSave: () => void;
  isSaving: boolean;
}

export function PermissionSetAdminsTab({
  availableAdmins,
  selectedAdminIds,
  originalAdminIds,
  onAdminsChange,
  onSave,
  isSaving,
}: PermissionSetAdminsTabProps) {
  const hasUnsavedChanges =
    JSON.stringify([...selectedAdminIds].sort()) !==
    JSON.stringify([...originalAdminIds].sort());

  return (
    <Panel aria-label="Administradores associados">
      <PanelHeader
        title="Administradores Associados"
        description="Atribua administradores a este conjunto de permissões"
      />
      <div className="flex flex-col gap-4 p-6">
        <AdminSelector
          admins={availableAdmins}
          selectedAdminIds={selectedAdminIds}
          onChange={onAdminsChange}
        />

        {hasUnsavedChanges && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-de-md bg-de-surface-sunken p-4">
            <p className="m-0">Você tem alterações não salvas nos administradores</p>
            <Button variant="primary" onClick={onSave} disabled={isSaving}>
              <Save strokeWidth={1.75} aria-hidden="true" />
              {isSaving ? "Salvando..." : "Salvar Administradores"}
            </Button>
          </div>
        )}
      </div>
    </Panel>
  );
}
