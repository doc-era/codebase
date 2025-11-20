"use client";

import { UserCircle, MoreVertical, Edit2, Trash2, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { BaseSectionProps } from "./types";

interface CustomerHeaderProps extends BaseSectionProps {
  isEditing: boolean;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  onDelete: () => void;
  formData: {
    name: string;
    isActive: boolean;
  };
  onFormDataChange: (data: { name?: string; isActive?: boolean }) => void;
  isSaving?: boolean;
}

export function CustomerHeader({
  customer,
  orgId: _orgId,
  isEditing,
  onEdit,
  onSave,
  onCancel,
  onDelete,
  formData,
  onFormDataChange,
  isSaving = false,
}: CustomerHeaderProps) {
  return (
    <div className="flex flex-col @[600px]:flex-row @[600px]:items-start gap-4 @[600px]:gap-6">
      <div className="flex items-start gap-4 flex-1">
        <div className="p-3 rounded-lg bg-muted flex-shrink-0">
          <UserCircle className="h-8 w-8 text-primary" />
        </div>
        <div className="flex-1 min-w-0 space-y-3">
          {isEditing ? (
            <>
              <Input
                value={formData.name}
                onChange={(e) => onFormDataChange({ name: e.target.value })}
                className="text-xl @[600px]:text-2xl font-bold"
                placeholder="Nome do cliente"
              />
              <div className="flex items-center gap-2 pt-1">
                <Switch
                  id="isActive"
                  checked={formData.isActive}
                  onCheckedChange={(checked) =>
                    onFormDataChange({ isActive: checked })
                  }
                />
                <Label htmlFor="isActive" className="text-sm font-medium">
                  {formData.isActive ? "Ativo" : "Inativo"}
                </Label>
              </div>
            </>
          ) : (
            <>
              <h2 className="text-xl @[600px]:text-2xl font-bold truncate">
                {customer.name}
              </h2>
              <Badge
                variant={customer.isActive ? "default" : "secondary"}
                className={
                  customer.isActive
                    ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                    : ""
                }
              >
                {customer.isActive ? "Ativo" : "Inativo"}
              </Badge>
            </>
          )}
        </div>
      </div>
      <div className="flex gap-2 items-start @[600px]:items-center">
        {isEditing ? (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={onCancel}
              disabled={isSaving}
            >
              <X className="h-4 w-4 mr-2" />
              Cancelar
            </Button>
            <Button size="sm" onClick={onSave} disabled={isSaving}>
              <Save className="h-4 w-4 mr-2" />
              {isSaving ? "Salvando..." : "Salvar"}
            </Button>
          </>
        ) : (
          <>
            <OrganizationPermissionGuard permission="customers.update">
              <Button size="sm" variant="outline" onClick={onEdit}>
                <Edit2 className="h-4 w-4 mr-2" />
                Editar
              </Button>
            </OrganizationPermissionGuard>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline">
                  <MoreVertical className="h-4 w-4" />
                  <span className="sr-only">Mais opções</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <OrganizationPermissionGuard permission="customers.delete">
                  <DropdownMenuItem
                    onClick={onDelete}
                    className="text-destructive focus:text-destructive"
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Excluir
                  </DropdownMenuItem>
                </OrganizationPermissionGuard>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </div>
    </div>
  );
}
