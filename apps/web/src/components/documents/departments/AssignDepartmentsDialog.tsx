"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Building2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { InlineError } from "@/components/de";
import { useCurrentMemberDepartmentsQuery } from "@/hooks/api/organizations/departments/use-current-member-departments.query";
import { useUpdateDocumentMutation } from "@/hooks/api/documents/use-update-document.mutation";

interface AssignDepartmentsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  documentId: string;
  documentName: string;
  currentDepartmentIds: string[];
}

export function AssignDepartmentsDialog({
  open,
  onOpenChange,
  organizationId,
  documentId,
  documentName,
  currentDepartmentIds,
}: AssignDepartmentsDialogProps) {
  const t = useTranslations();
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);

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

  const updateDocumentMutation = useUpdateDocumentMutation({ organizationId });

  // Initialize selected departments when dialog opens or current departments change
  useEffect(() => {
    if (open) {
      setSelectedDepartments(currentDepartmentIds);
    }
  }, [open, currentDepartmentIds]);

  const handleToggleDepartment = (departmentId: string) => {
    setSelectedDepartments((prev) =>
      prev.includes(departmentId)
        ? prev.filter((id) => id !== departmentId)
        : [...prev, departmentId]
    );
  };

  const handleSubmit = async () => {
    try {
      await updateDocumentMutation.mutateAsync({
        documentId,
        departmentIds:
          selectedDepartments.length > 0 ? selectedDepartments : undefined,
      });
      onOpenChange(false);
    } catch {
      // Error is handled by the mutation
    }
  };

  const handleClose = () => {
    if (!updateDocumentMutation.isPending) {
      setSelectedDepartments([]);
      onOpenChange(false);
    }
  };

  const hasChanges =
    JSON.stringify([...selectedDepartments].sort()) !==
    JSON.stringify([...currentDepartmentIds].sort());

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            {t("documents.dialogs.assignDepartments.title")}
          </DialogTitle>
          <DialogDescription>
            {t("documents.dialogs.assignDepartments.description", {
              name: documentName,
            })}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {updateDocumentMutation.isError && (
            <Alert variant="destructive">
              <AlertDescription>
                {t("documents.dialogs.assignDepartments.error")}
              </AlertDescription>
            </Alert>
          )}

          {isLoadingDepartments ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : departmentsFailed && !departmentsData ? (
            <InlineError onRetry={refetchDepartments} retrying={isRefetchingDepartments}>
              {t("documents.dialogs.fields.departmentsLoadError")}
            </InlineError>
          ) : departmentsData?.departments &&
            departmentsData.departments.length > 0 ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                {t("documents.dialogs.assignDepartments.hint")}
              </p>
              <div className="space-y-2 max-h-[400px] overflow-y-auto border rounded-md p-3">
                {departmentsData.departments.map((department) => (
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
                      disabled={updateDocumentMutation.isPending}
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
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-sm text-muted-foreground">
                {t("documents.dialogs.assignDepartments.empty")}
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={updateDocumentMutation.isPending}
          >
            {t("documents.dialogs.cancel")}
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={
              updateDocumentMutation.isPending ||
              !hasChanges ||
              isLoadingDepartments ||
              (departmentsFailed && !departmentsData)
            }
          >
            {updateDocumentMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t("documents.dialogs.edit.saving")}
              </>
            ) : (
              t("documents.dialogs.edit.submit")
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

