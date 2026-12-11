"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useListDocumentTypesQuery } from "@/hooks/api/documents/document-types/use-list-document-types.query";
import { useDocumentTypesQuery } from "@/hooks/api/documents/document-types/use-document-types.query";
import { useAssignDocumentTypesMutation } from "@/hooks/api/documents/document-types/use-assign-document-types.mutation";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { InlineError } from "@/components/de";

interface AssignDocumentTypesDialogProps {
  organizationId: string;
  documentId: string;
  documentName: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AssignDocumentTypesDialog({
  organizationId,
  documentId,
  documentName,
  open,
  onOpenChange,
}: AssignDocumentTypesDialogProps) {
  const t = useTranslations();
  const [search, setSearch] = useState("");
  const [selectedTypeIds, setSelectedTypeIds] = useState<string[]>([]);

  const {
    data: typesData,
    isLoading: isLoadingTypes,
    isError: typesFailed,
    refetch: retryTypes,
    isRefetching: isRetryingTypes,
  } = useListDocumentTypesQuery({
    organizationId,
    search,
    limit: 100,
  });

  const {
    data: currentTypesData,
    isError: currentTypesFailed,
    refetch: retryCurrentTypes,
    isRefetching: isRetryingCurrentTypes,
  } = useDocumentTypesQuery({
    organizationId,
    documentId,
  });

  const assignMutation = useAssignDocumentTypesMutation({ organizationId });

  // Initialize selected types when dialog opens
  useEffect(() => {
    if (open && currentTypesData) {
      setSelectedTypeIds(
        currentTypesData.documentTypes.map((dt) => dt.documentTypeId)
      );
    }
  }, [open, currentTypesData]);

  const handleToggleType = (typeId: string) => {
    setSelectedTypeIds((prev) =>
      prev.includes(typeId)
        ? prev.filter((id) => id !== typeId)
        : [...prev, typeId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    await assignMutation.mutateAsync({
      documentId,
      data: { documentTypeIds: selectedTypeIds },
    });
    onOpenChange(false);
  };

  const description = t.rich("documents.documentTypes.assign.description", {
    name: documentName,
    strong: (chunks) => <strong>{chunks}</strong>,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[80vh] overflow-y-auto">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle>{t("documents.documentTypes.assign.title")}</DialogTitle>
            <DialogDescription>
              {description}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t("documents.documentTypes.assign.searchPlaceholder")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
              />
            </div>

            {currentTypesFailed && !currentTypesData && (
              <InlineError onRetry={retryCurrentTypes} retrying={isRetryingCurrentTypes}>
                {t("documents.documentTypes.assign.currentLoadError")}
              </InlineError>
            )}

            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {isLoadingTypes ? (
                <>
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center space-x-2">
                      <Skeleton className="h-4 w-4" />
                      <Skeleton className="h-4 w-full" />
                    </div>
                  ))}
                </>
              ) : typesFailed ? (
                <InlineError onRetry={retryTypes} retrying={isRetryingTypes}>
                  {t("documents.documentTypes.assign.listLoadError")}
                </InlineError>
              ) : typesData && typesData.documentTypes.length > 0 ? (
                typesData.documentTypes.map((type) => (
                  <div key={type.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={type.id}
                      checked={selectedTypeIds.includes(type.id)}
                      onCheckedChange={() => handleToggleType(type.id)}
                    />
                    <Label
                      htmlFor={type.id}
                      className="text-sm font-normal cursor-pointer flex-1"
                    >
                      {type.name}
                    </Label>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  {search
                    ? t("documents.documentTypes.assign.noResults")
                    : t("documents.documentTypes.assign.noneRegistered")}
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              {t("documents.documentTypes.assign.cancel")}
            </Button>
            {/* Saving without the current types would drop the existing ones. */}
            <Button
              type="submit"
              disabled={assignMutation.isPending || (currentTypesFailed && !currentTypesData)}
            >
              {assignMutation.isPending
                ? t("documents.documentTypes.assign.saving")
                : t("documents.documentTypes.assign.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
