"use client";

import { useState, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import type { Translate } from "@/i18n/translate";
import * as z from "zod";
import { Loader2, FolderEdit } from "lucide-react";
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
import { InlineError } from "@/components/de";
import { useCurrentMemberDepartmentsQuery } from "@/hooks/api/organizations/departments/use-current-member-departments.query";
import { useUpdateFolderMutation } from "@/hooks/api/documents/use-update-folder.mutation";
import { TreeNode } from "@/types/document";

function makeEditFolderSchema(t: Translate) {
  return z.object({
    name: z
      .string()
      .min(1, t("documents.dialogs.fields.nameRequired"))
      .max(255, t("documents.dialogs.fields.nameTooLong")),
    description: z.string().optional(),
  });
}

type EditFolderFormData = z.infer<ReturnType<typeof makeEditFolderSchema>>;

interface EditFolderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  folder: TreeNode;
}

export function EditFolderDialog({
  open,
  onOpenChange,
  organizationId,
  folder,
}: EditFolderDialogProps) {
  const t = useTranslations();
  const editFolderSchema = useMemo(() => makeEditFolderSchema(t), [t]);
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
  } = useForm<EditFolderFormData>({
    resolver: zodResolver(editFolderSchema),
  });

  const {
    data: departmentsData,
    isLoading: isLoadingDepartments,
    isError: departmentsFailed,
    refetch: refetchDepartments,
    isRefetching: isRefetchingDepartments,
  } = useCurrentMemberDepartmentsQuery({
    organizationId,
    enabled: open,
  });
  const departmentsLoadFailed = departmentsFailed && !departmentsData;

  const updateMutation = useUpdateFolderMutation({ organizationId });

  // Initialize form when folder changes or dialog opens
  useEffect(() => {
    if (open && folder) {
      setValue("name", folder.name);
      setValue("description", "");
      setSelectedDepartments(folder.departments.map((d) => d.id));
    }
  }, [open, folder, setValue]);

  const handleToggleDepartment = (departmentId: string) => {
    setSelectedDepartments((prev) =>
      prev.includes(departmentId)
        ? prev.filter((id) => id !== departmentId)
        : [...prev, departmentId]
    );
  };

  const onSubmit = async (data: EditFolderFormData) => {
    updateMutation.mutate(
      {
        folderId: folder.id,
        name: data.name,
        description: data.description,
        departmentIds:
          selectedDepartments.length > 0 ? selectedDepartments : undefined,
      },
      {
        onSuccess: () => {
          handleClose();
        },
      }
    );
  };

  const handleClose = () => {
    if (!updateMutation.isPending) {
      reset();
      setSelectedDepartments([]);
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FolderEdit className="h-5 w-5" />
            {t("documents.folders.edit.title")}
          </DialogTitle>
          <DialogDescription>
            {t("documents.folders.edit.description")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {updateMutation.isError && (
            <Alert variant="destructive">
              <AlertDescription>
                {t("documents.folders.edit.error")}
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="name">
              {t("documents.dialogs.fields.name")}{" "}
              <span className="text-destructive">*</span>
            </Label>
            <Input
              id="name"
              placeholder={t("documents.folders.create.namePlaceholder")}
              {...register("name")}
              className={errors.name ? "border-destructive" : ""}
              disabled={updateMutation.isPending}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">
              {t("documents.dialogs.fields.description")}
            </Label>
            <Textarea
              id="description"
              placeholder={t("documents.folders.create.descriptionPlaceholder")}
              rows={3}
              {...register("description")}
              disabled={updateMutation.isPending}
            />
            {errors.description && (
              <p className="text-sm text-destructive">
                {errors.description.message}
              </p>
            )}
          </div>

          {(isLoadingDepartments ||
            departmentsLoadFailed ||
            (departmentsData?.departments &&
              departmentsData.departments.length > 0)) && (
            <div className="space-y-3">
              <Label>{t("documents.dialogs.fields.departments")}</Label>
              <p className="text-xs text-muted-foreground">
                {t("documents.folders.edit.departmentsHint")}
              </p>

              {isLoadingDepartments ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : departmentsLoadFailed ? (
                <InlineError onRetry={refetchDepartments} retrying={isRefetchingDepartments}>
                  {t("documents.dialogs.fields.departmentsLoadError")}
                </InlineError>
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
                        disabled={updateMutation.isPending}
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
              disabled={updateMutation.isPending}
            >
              {t("documents.dialogs.cancel")}
            </Button>
            <Button type="submit" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t("documents.dialogs.edit.saving")}
                </>
              ) : (
                t("documents.dialogs.edit.submit")
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
