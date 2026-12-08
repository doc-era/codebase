"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, X } from "lucide-react";
import { PanelError } from "@/components/de";
import { useListRolesQuery } from "@/hooks/api/workflows/roles/use-list-roles.query";
import { useListMemberRolesQuery } from "@/hooks/api/workflows/roles/use-list-member-roles.query";
import { useAssignRolesMutation } from "@/hooks/api/workflows/roles/use-assign-roles.mutation";
import { useRemoveRoleMutation } from "@/hooks/api/workflows/roles/use-remove-role.mutation";

interface AssignRolesDialogProps {
  orgId: string;
  memberId: string;
  memberName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AssignRolesDialog({
  orgId,
  memberId,
  memberName,
  open,
  onOpenChange,
}: AssignRolesDialogProps) {
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);

  const {
    data: allRolesData,
    isLoading: isLoadingRoles,
    isError: rolesFailed,
    refetch: retryRoles,
    isRefetching: isRetryingRoles,
  } = useListRolesQuery({
    orgId,
    enabled: open,
  });

  const {
    data: memberRolesData,
    isLoading: isLoadingMemberRoles,
    isError: memberRolesFailed,
    refetch: retryMemberRoles,
    isRefetching: isRetryingMemberRoles,
  } = useListMemberRolesQuery({
      orgId,
      memberId,
      enabled: open,
    });

  const assignMutation = useAssignRolesMutation({
    organizationId: orgId,
    memberId,
  });
  const removeMutation = useRemoveRoleMutation({
    organizationId: orgId,
    memberId,
  });

  const memberRoleIds = new Set(memberRolesData?.roles.map((r) => r.id) || []);
  const availableRoles =
    allRolesData?.roles.filter((r) => r.isActive && !memberRoleIds.has(r.id)) ||
    [];

  const handleToggleRole = (roleId: string) => {
    setSelectedRoles((prev) =>
      prev.includes(roleId)
        ? prev.filter((id) => id !== roleId)
        : [...prev, roleId]
    );
  };

  const handleAssign = () => {
    if (selectedRoles.length === 0) return;

    assignMutation.mutate(
      { roleIds: selectedRoles },
      {
        onSuccess: () => {
          setSelectedRoles([]);
        },
      }
    );
  };

  const handleRemoveRole = (roleId: string) => {
    removeMutation.mutate(roleId);
  };

  const isLoading = isLoadingRoles || isLoadingMemberRoles;
  // Both lists are needed to tell assigned roles from available ones.
  const loadFailed = rolesFailed || memberRolesFailed;
  const retryLoad = () => {
    if (rolesFailed) retryRoles();
    if (memberRolesFailed) retryMemberRoles();
  };
  const currentRoles = memberRolesData?.roles || [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Gerenciar cargos de {memberName}</DialogTitle>
          <DialogDescription>
            Adicione ou remova cargos organizacionais para este membro
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : loadFailed ? (
          <PanelError
            title="Não foi possível carregar os cargos"
            onRetry={retryLoad}
            retrying={isRetryingRoles || isRetryingMemberRoles}
            className="py-6"
          />
        ) : (
          <div className="space-y-6">
            {/* Current Roles */}
            <div>
              <h4 className="text-sm font-medium mb-3">Cargos Atuais</h4>
              {currentRoles.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {currentRoles.map((role) => (
                    <Badge key={role.id} variant="secondary" className="pr-1">
                      {role.name}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-4 w-4 p-0 ml-2 hover:bg-transparent"
                        onClick={() => handleRemoveRole(role.id)}
                        disabled={removeMutation.isPending}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Nenhum cargo atribuído
                </p>
              )}
            </div>

            {/* Available Roles */}
            <div>
              <h4 className="text-sm font-medium mb-3">
                Adicionar cargos disponíveis
              </h4>
              {availableRoles.length > 0 ? (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {availableRoles.map((role) => (
                    <div
                      key={role.id}
                      className="flex items-start gap-3 p-3 border rounded-lg hover:bg-accent cursor-pointer"
                      onClick={() => handleToggleRole(role.id)}
                    >
                      <Checkbox
                        checked={selectedRoles.includes(role.id)}
                        onCheckedChange={() => handleToggleRole(role.id)}
                      />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-medium">{role.name}</p>
                          {role.isSystemRole && (
                            <Badge variant="secondary" className="text-xs">
                              Sistema
                            </Badge>
                          )}
                        </div>
                        {role.description && (
                          <p className="text-sm text-muted-foreground mt-1">
                            {role.description}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Todos os cargos disponíveis já foram atribuídos
                </p>
              )}
            </div>

            {availableRoles.length > 0 && (
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={assignMutation.isPending}
                >
                  Fechar
                </Button>
                <Button
                  onClick={handleAssign}
                  disabled={
                    selectedRoles.length === 0 || assignMutation.isPending
                  }
                >
                  {assignMutation.isPending
                    ? "Atribuindo..."
                    : `Atribuir ${selectedRoles.length} cargo${
                        selectedRoles.length !== 1 ? "s" : ""
                      }`}
                </Button>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
