"use client";

import { useState, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import type { Translate } from "@/i18n/translate";
import * as z from "zod";
import { Loader2, FileEdit } from "lucide-react";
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
import { useUpdateDocumentMutation } from "@/hooks/api/documents/use-update-document.mutation";
import { useListDocumentDatesQuery } from "@/hooks/api/documents/dates/use-list-document-dates.query";
import { useCreateDocumentDateMutation } from "@/hooks/api/documents/dates/use-create-document-date.mutation";
import { useUpdateDocumentDateMutation } from "@/hooks/api/documents/dates/use-update-document-date.mutation";
import { useDeleteDocumentDateMutation } from "@/hooks/api/documents/dates/use-delete-document-date.mutation";
import {
  DocumentDatesManager,
  DocumentDateInput,
} from "../../dates/DocumentDatesManager";
import { TreeNode } from "@/types/document";

function makeEditDocumentSchema(t: Translate) {
  return z.object({
    name: z
      .string()
      .min(1, t("documents.dialogs.fields.nameRequired"))
      .max(255, t("documents.dialogs.fields.nameTooLong")),
    description: z.string().optional(),
  });
}

type EditDocumentFormData = z.infer<
  ReturnType<typeof makeEditDocumentSchema>
>;

interface EditDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  document: TreeNode;
}

export function EditDocumentDialog({
  open,
  onOpenChange,
  organizationId,
  document,
}: EditDocumentDialogProps) {
  const t = useTranslations();
  const editDocumentSchema = useMemo(() => makeEditDocumentSchema(t), [t]);
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [documentDates, setDocumentDates] = useState<DocumentDateInput[]>([]);
  const [initialDates, setInitialDates] = useState<DocumentDateInput[]>([]);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
  } = useForm<EditDocumentFormData>({
    resolver: zodResolver(editDocumentSchema),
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

  const {
    data: datesData,
    isLoading: isLoadingDates,
    isError: datesFailed,
    refetch: refetchDates,
    isRefetching: isRefetchingDates,
  } = useListDocumentDatesQuery({
    organizationId,
    documentId: document.id,
    enabled: open,
  });

  const updateDocumentMutation = useUpdateDocumentMutation({ organizationId });
  const createDateMutation = useCreateDocumentDateMutation({
    organizationId,
    documentId: document.id,
  });
  const updateDateMutation = useUpdateDocumentDateMutation({
    organizationId,
    documentId: document.id,
  });
  const deleteDateMutation = useDeleteDocumentDateMutation({
    organizationId,
    documentId: document.id,
  });

  // Initialize form when document changes or dialog opens
  useEffect(() => {
    if (open && document) {
      setValue("name", document.name);
      setValue("description", "");
      setSelectedDepartments(document.departments.map((d) => d.id));
    }
  }, [open, document, setValue]);

  // Initialize dates when they're loaded
  useEffect(() => {
    if (datesData?.dates) {
      const dates = datesData.dates.map((date) => ({
        id: date.id,
        label: date.label,
        date: date.date,
      }));
      setDocumentDates(dates);
      setInitialDates(dates);
    }
  }, [datesData]);

  const handleToggleDepartment = (departmentId: string) => {
    setSelectedDepartments((prev) =>
      prev.includes(departmentId)
        ? prev.filter((id) => id !== departmentId)
        : [...prev, departmentId]
    );
  };

  const onSubmit = async (data: EditDocumentFormData) => {
    try {
      // Step 1: Update document metadata
      await updateDocumentMutation.mutateAsync({
        documentId: document.id,
        name: data.name,
        description: data.description,
        departmentIds:
          selectedDepartments.length > 0 ? selectedDepartments : undefined,
      });

      // Step 2: Handle dates changes
      // Find dates to create (new dates without id)
      const datesToCreate = documentDates.filter((date) => !date.id);

      // Find dates to update (existing dates that changed)
      const datesToUpdate = documentDates.filter((date) => {
        if (!date.id) return false;
        const initial = initialDates.find((d) => d.id === date.id);
        return (
          initial &&
          (initial.label !== date.label || initial.date !== date.date)
        );
      });

      // Find dates to delete (initial dates not in current list)
      const datesToDelete = initialDates.filter(
        (initialDate) => !documentDates.find((d) => d.id === initialDate.id)
      );

      // Execute all date operations
      await Promise.all([
        ...datesToCreate.map((date) =>
          createDateMutation.mutateAsync({
            label: date.label,
            date: date.date,
          })
        ),
        ...datesToUpdate.map((date) =>
          updateDateMutation.mutateAsync({
            dateId: date.id!,
            label: date.label,
            date: date.date,
          })
        ),
        ...datesToDelete.map((date) =>
          deleteDateMutation.mutateAsync({ dateId: date.id! })
        ),
      ]);

      // Success
      handleClose();
    } catch {
      // Errors are handled by mutations
    }
  };

  const handleClose = () => {
    if (
      !updateDocumentMutation.isPending &&
      !createDateMutation.isPending &&
      !updateDateMutation.isPending &&
      !deleteDateMutation.isPending
    ) {
      reset();
      setSelectedDepartments([]);
      setDocumentDates([]);
      setInitialDates([]);
      onOpenChange(false);
    }
  };

  const isPending =
    updateDocumentMutation.isPending ||
    createDateMutation.isPending ||
    updateDateMutation.isPending ||
    deleteDateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileEdit className="h-5 w-5" />
            {t("documents.dialogs.edit.title")}
          </DialogTitle>
          <DialogDescription>
            {t("documents.dialogs.edit.description")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {updateDocumentMutation.isError && (
            <Alert variant="destructive">
              <AlertDescription>
                {t("documents.dialogs.edit.error")}
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="name">
              {t("documents.dialogs.fields.name")} <span className="text-destructive">*</span>
            </Label>
            <Input
              id="name"
              placeholder={t("documents.dialogs.fields.namePlaceholder")}
              {...register("name")}
              className={errors.name ? "border-destructive" : ""}
              disabled={isPending}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">{t("documents.dialogs.fields.description")}</Label>
            <Textarea
              id="description"
              placeholder={t("documents.dialogs.fields.descriptionPlaceholder")}
              rows={3}
              {...register("description")}
              disabled={isPending}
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
                {t("documents.dialogs.edit.departmentsHint")}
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
                        disabled={isPending}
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

          {isLoadingDates ? (
            <div className="flex items-center justify-center py-4">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : datesFailed && !datesData ? (
            // Hide the editor so the dates don't look empty; saving leaves them untouched.
            <InlineError onRetry={refetchDates} retrying={isRefetchingDates}>
              {t("documents.dialogs.edit.datesLoadError")}
            </InlineError>
          ) : (
            <DocumentDatesManager
              dates={documentDates}
              onChange={setDocumentDates}
              disabled={isPending}
            />
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isPending}
            >
              {t("documents.dialogs.cancel")}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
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
