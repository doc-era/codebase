"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Loader2, FolderPlus } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useCurrentMemberDepartmentsQuery } from "@/hooks/api/organizations/departments/use-current-member-departments.query";
import { useCreateFolderMutation } from "@/hooks/api/documents/use-create-folder.mutation";

const createFolderSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório").max(255, "Nome muito longo"),
  description: z.string().optional(),
});

type CreateFolderFormData = z.infer<typeof createFolderSchema>;

interface CreateFolderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  parentFolderId?: string;
}

export function CreateFolderDialog({
  open,
  onOpenChange,
  organizationId,
  parentFolderId,
}: CreateFolderDialogProps) {
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<CreateFolderFormData>({
    resolver: zodResolver(createFolderSchema),
  });

  const { data: departmentsData, isLoading: isLoadingDepartments } =
    useCurrentMemberDepartmentsQuery({
      organizationId,
      enabled: open,
    });

  const createMutation = useCreateFolderMutation({ organizationId });

  const handleToggleDepartment = (departmentId: string) => {
    setSelectedDepartments((prev) =>
      prev.includes(departmentId)
        ? prev.filter((id) => id !== departmentId)
        : [...prev, departmentId]
    );
  };

  const onSubmit = (data: CreateFolderFormData) => {
    createMutation.mutate(
      {
        name: data.name,
        description: data.description,
        parentFolderId,
        departmentIds:
          selectedDepartments.length > 0 ? selectedDepartments : undefined,
      },
      {
        onSuccess: () => {
          reset();
          setSelectedDepartments([]);
          onOpenChange(false);
        },
      }
    );
  };

  const handleClose = () => {
    if (!createMutation.isPending) {
      reset();
      setSelectedDepartments([]);
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FolderPlus className="h-5 w-5" />
            Nova Pasta
          </DialogTitle>
          <DialogDescription>
            Crie uma nova pasta para organizar seus documentos
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {createMutation.isError && (
            <Alert variant="destructive">
              <AlertDescription>
                Erro ao criar pasta. Tente novamente.
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="name">
              Nome <span className="text-destructive">*</span>
            </Label>
            <Input
              id="name"
              placeholder="Nome da pasta"
              {...register("name")}
              className={errors.name ? "border-destructive" : ""}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Descrição</Label>
            <Textarea
              id="description"
              placeholder="Descreva o conteúdo desta pasta (opcional)"
              rows={3}
              {...register("description")}
            />
            {errors.description && (
              <p className="text-sm text-destructive">
                {errors.description.message}
              </p>
            )}
          </div>

          {(isLoadingDepartments ||
            (departmentsData?.departments &&
              departmentsData.departments.length > 0)) && (
            <div className="space-y-3">
              <Label>Departamentos (opcional)</Label>
              <p className="text-xs text-muted-foreground">
                Selecione os departamentos que terão acesso a esta pasta. Se
                nenhum for selecionado, todos terão acesso.
              </p>

              {isLoadingDepartments ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className="space-y-2 max-h-[200px] overflow-y-auto border rounded-md p-3">
                  {departmentsData?.departments.map((department) => (
                    <div
                      key={department.id}
                      className="flex items-center space-x-2"
                    >
                      <Checkbox
                        id={department.id}
                        checked={selectedDepartments.includes(department.id)}
                        onCheckedChange={() =>
                          handleToggleDepartment(department.id)
                        }
                        disabled={createMutation.isPending}
                      />
                      <Label
                        htmlFor={department.id}
                        className="text-sm font-normal cursor-pointer flex-1"
                      >
                        {department.name}
                        {department.description && (
                          <span className="text-xs text-muted-foreground block">
                            {department.description}
                          </span>
                        )}
                      </Label>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={createMutation.isPending}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={createMutation.isPending}>
              {createMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Criando...
                </>
              ) : (
                "Criar Pasta"
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
