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
    <Card>
      <CardHeader>
        <CardTitle>Administradores Associados</CardTitle>
        <CardDescription>
          Atribua administradores a este conjunto de permissões
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <AdminSelector
          admins={availableAdmins}
          selectedAdminIds={selectedAdminIds}
          onChange={onAdminsChange}
        />

        {hasUnsavedChanges && (
          <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
            <div className="text-sm">
              Você tem alterações não salvas nos administradores
            </div>
            <Button onClick={onSave} disabled={isSaving}>
              <Save className="mr-2 h-4 w-4" />
              {isSaving ? "Salvando..." : "Salvar Administradores"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
