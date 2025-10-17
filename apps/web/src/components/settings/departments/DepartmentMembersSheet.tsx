"use client";

import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { UserPlus, Trash2, Loader2 } from "lucide-react";
import { AxiosError } from "axios";
import { useGetDepartmentQuery } from "@/hooks/api/organizations/departments/get-department.query";
import { useMemberDepartments } from "@/hooks/api/organizations/departments/use-member-departments";
import { useAssignMemberDepartmentsMutation } from "@/hooks/api/organizations/departments/assign-member-departments.mutation";
import { OrganizationPermissionGuard } from "@/components/guards/OrganizationPermissionGuard";
import { AddDepartmentMembersDialog } from "./AddDepartmentMembersDialog";
import { toast } from "sonner";

interface DepartmentMembersSheetProps {
  organizationId: string;
  departmentId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DepartmentMembersSheet({
  organizationId,
  departmentId,
  open,
  onOpenChange,
}: DepartmentMembersSheetProps) {
  const [addMembersOpen, setAddMembersOpen] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const { data: department, isLoading } = useGetDepartmentQuery({
    organizationId,
    departmentId: departmentId || "",
    enabled: !!departmentId && open,
  });

  // Fetch all departments with members to track department assignments
  const { getMemberDepartmentIds } = useMemberDepartments({
    organizationId,
    enabled: open,
  });

  const assignMutation = useAssignMemberDepartmentsMutation({
    organizationId,
  });

  // Get member IDs currently in this department
  const currentMemberIds = department?.members?.map((m) => m.id) || [];

  const handleRemoveMember = async () => {
    if (!memberToRemove || !departmentId) return;

    try {
      // Get the member's current departments
      const currentDepartments = getMemberDepartmentIds(memberToRemove.id);

      // Remove this department from their list
      const updatedDepartments = currentDepartments.filter(
        (id) => id !== departmentId
      );

      await assignMutation.mutateAsync({
        memberId: memberToRemove.id,
        data: { departmentIds: updatedDepartments },
      });

      toast.success("Membro removido do departamento");
      setMemberToRemove(null);
    } catch (error) {
      const axiosError = error as AxiosError<{ message?: string }>;
      toast.error(
        axiosError.response?.data?.message || "Erro ao remover membro"
      );
    }
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="sm:max-w-md p-6">
          <SheetHeader>
            <SheetTitle>{department?.name || "Departamento"}</SheetTitle>
            <SheetDescription>
              {department?.description || "Sem descrição"}
            </SheetDescription>
          </SheetHeader>

          <div className="mt-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-medium">
                Membros ({department?.members?.length || 0})
              </h3>

              <OrganizationPermissionGuard permission="departments.manage">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setAddMembersOpen(true)}
                  disabled={!departmentId}
                >
                  <UserPlus className="h-4 w-4 mr-2" />
                  Adicionar
                </Button>
              </OrganizationPermissionGuard>
            </div>

            {isLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <Skeleton className="h-10 w-10 rounded-full" />
                    <div className="space-y-2 flex-1">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-48" />
                    </div>
                  </div>
                ))}
              </div>
            ) : department?.members && department.members.length > 0 ? (
              <div className="space-y-2">
                {department.members.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <Avatar className="h-9 w-9">
                      <AvatarFallback>
                        {member.user.firstName[0]}
                        {member.user.lastName[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {member.user.firstName} {member.user.lastName}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {member.user.email}
                      </p>
                    </div>

                    <OrganizationPermissionGuard permission="departments.manage">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() =>
                          setMemberToRemove({
                            id: member.id,
                            name: `${member.user.firstName} ${member.user.lastName}`,
                          })
                        }
                        disabled={assignMutation.isPending}
                      >
                        {assignMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </Button>
                    </OrganizationPermissionGuard>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-sm text-muted-foreground mb-4">
                  Nenhum membro neste departamento
                </p>
                <OrganizationPermissionGuard permission="departments.manage">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setAddMembersOpen(true)}
                    disabled={!departmentId}
                  >
                    <UserPlus className="h-4 w-4 mr-2" />
                    Adicionar Membros
                  </Button>
                </OrganizationPermissionGuard>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Add Members Dialog */}
      {departmentId && (
        <AddDepartmentMembersDialog
          open={addMembersOpen}
          onOpenChange={setAddMembersOpen}
          organizationId={organizationId}
          departmentId={departmentId}
          currentMemberIds={currentMemberIds}
        />
      )}

      {/* Remove Confirmation Dialog */}
      <AlertDialog
        open={!!memberToRemove}
        onOpenChange={(open) => !open && setMemberToRemove(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover membro do departamento?</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja remover{" "}
              <strong>{memberToRemove?.name}</strong> deste departamento? Esta
              ação pode ser desfeita adicionando o membro novamente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={assignMutation.isPending}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemoveMember}
              disabled={assignMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {assignMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Removendo...
                </>
              ) : (
                "Remover"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
