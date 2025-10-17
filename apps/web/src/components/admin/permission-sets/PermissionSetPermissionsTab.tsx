"use client";

import { Save } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
    <Card>
      <CardHeader>
        <CardTitle>Configurar Permissões</CardTitle>
        <CardDescription>
          Selecione as permissões que este conjunto deve ter
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <PermissionSelector
          availablePermissions={availablePermissions}
          selectedPermissionIds={selectedPermissionIds}
          onChange={onPermissionsChange}
        />

        {hasUnsavedChanges && (
          <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
            <div className="text-sm">
              Você tem alterações não salvas nas permissões
            </div>
            <Button onClick={onSave} disabled={isSaving}>
              <Save className="mr-2 h-4 w-4" />
              {isSaving ? "Salvando..." : "Salvar Permissões"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
