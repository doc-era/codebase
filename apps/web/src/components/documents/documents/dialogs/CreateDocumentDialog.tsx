"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import type { Translate } from "@/i18n/translate";
import * as z from "zod";
import { Loader2, FilePlus, Check, Plus, X } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { InlineError } from "@/components/de";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useCurrentMemberDepartmentsQuery } from "@/hooks/api/organizations/departments/use-current-member-departments.query";
import { useCreateDocumentMutation } from "@/hooks/api/documents/use-create-document.mutation";
import { useUploadFileMutation } from "@/hooks/api/storage/use-upload-file.mutation";
import { useListDocumentTypesQuery } from "@/hooks/api/documents/document-types/use-list-document-types.query";
import { DocumentType } from "@/types/document";
import { DocumentUploadDropzone } from "../DocumentUploadDropzone";
import {
  DocumentDatesManager,
  DocumentDateInput,
} from "../../dates/DocumentDatesManager";
import { toast } from "sonner";
import { WorkflowsFeatureGate } from "@/components/workflows/WorkflowsFeatureGate";

function makeCreateDocumentSchema(t: Translate) {
  return z.object({
    name: z
      .string()
      .min(1, t("documents.dialogs.fields.nameRequired"))
      .max(255, t("documents.dialogs.fields.nameTooLong")),
    description: z.string().optional(),
  });
}

type CreateDocumentFormData = z.infer<
  ReturnType<typeof makeCreateDocumentSchema>
>;

interface CreateDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  folderId?: string;
}

export function CreateDocumentDialog({
  open,
  onOpenChange,
  organizationId,
  folderId,
}: CreateDocumentDialogProps) {
  const t = useTranslations();
  const createDocumentSchema = useMemo(() => makeCreateDocumentSchema(t), [t]);
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [selectedDocumentTypes, setSelectedDocumentTypes] = useState<string[]>(
    []
  );
  const [documentTypesOpen, setDocumentTypesOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [documentDates, setDocumentDates] = useState<DocumentDateInput[]>([]);
  const [isUploading, setIsUploading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    setValue,
    getValues,
  } = useForm<CreateDocumentFormData>({
    resolver: zodResolver(createDocumentSchema),
  });

  useEffect(() => {
    if (!selectedFile) {
      return;
    }

    if (getValues("name") === "") {
      // Drop only the extension: "Captura 13.11.28.png" → "Captura 13.11.28"
      setValue("name", selectedFile.name.replace(/\.[^.]+$/, "") || selectedFile.name);
    }
  }, [selectedFile, setValue, getValues]);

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
    data: documentTypesData,
    isError: documentTypesFailed,
    refetch: refetchDocumentTypes,
    isRefetching: isRefetchingDocumentTypes,
  } = useListDocumentTypesQuery({
    organizationId,
    page: 1,
    limit: 100,
  });

  const uploadMutation = useUploadFileMutation({
    organizationId,
    folder: "documents",
  });
  const createMutation = useCreateDocumentMutation({ organizationId });

  const handleToggleDepartment = (departmentId: string) => {
    setSelectedDepartments((prev) =>
      prev.includes(departmentId)
        ? prev.filter((id) => id !== departmentId)
        : [...prev, departmentId]
    );
  };

  const onSubmit = async (data: CreateDocumentFormData) => {
    if (!selectedFile) {
      toast.error(t("documents.dialogs.create.selectFile"));
      return;
    }

    try {
      setIsUploading(true);

      // Step 1: Upload file
      const uploadResult = await uploadMutation.mutateAsync(selectedFile);

      // Step 2: Create document with storage file ID
      await createMutation.mutateAsync({
        name: data.name,
        description: data.description,
        folderId,
        departmentIds:
          selectedDepartments.length > 0 ? selectedDepartments : undefined,
        documentTypeIds:
          selectedDocumentTypes.length > 0 ? selectedDocumentTypes : undefined,
        storageFileId: uploadResult.id,
        dates: documentDates.length > 0 ? documentDates : undefined,
      });

      // Success
      reset();
      setSelectedDepartments([]);
      setSelectedDocumentTypes([]);
      setSelectedFile(null);
      setDocumentDates([]);
      onOpenChange(false);
    } catch {
      // Error is handled by mutations
    } finally {
      setIsUploading(false);
    }
  };

  const handleClose = () => {
    if (!isUploading && !createMutation.isPending) {
      reset();
      setSelectedDepartments([]);
      setSelectedDocumentTypes([]);
      setSelectedFile(null);
      setDocumentDates([]);
      onOpenChange(false);
    }
  };

  const isPending = isUploading || createMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FilePlus className="h-5 w-5" />
            {t("documents.dialogs.create.title")}
          </DialogTitle>
          <DialogDescription>
            {t("documents.dialogs.create.description")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {(createMutation.isError || uploadMutation.isError) && (
            <Alert variant="destructive">
              <AlertDescription>
                {t("documents.dialogs.create.error")}
              </AlertDescription>
            </Alert>
          )}

          {/* Upload Dropzone */}
          <div className="space-y-2">
            <Label>
              {t("documents.dialogs.fields.file")} <span className="text-destructive">*</span>
            </Label>
            <DocumentUploadDropzone
              file={selectedFile}
              onFileSelect={setSelectedFile}
              disabled={isPending}
            />
          </div>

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
                {t("documents.dialogs.create.departmentsHint")}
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

          <WorkflowsFeatureGate orgId={organizationId}>
            <div className="space-y-3">
              <Label>{t("documents.dialogs.create.typesLabel")}</Label>
              <p className="text-xs text-muted-foreground">
                {t("documents.dialogs.create.typesHint")}
              </p>

              <Popover
                open={documentTypesOpen}
                onOpenChange={setDocumentTypesOpen}
              >
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    role="combobox"
                    className="w-full justify-between"
                    type="button"
                    disabled={isPending}
                  >
                    {selectedDocumentTypes.length > 0
                      ? t("documents.dialogs.create.typesSelected", {
                          count: selectedDocumentTypes.length,
                        })
                      : t("documents.dialogs.create.typesPlaceholder")}
                    <Plus className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-full p-0">
                  <Command>
                    <CommandInput placeholder={t("documents.dialogs.create.typesSearch")} />
                    <CommandEmpty>{t("documents.dialogs.create.typesEmpty")}</CommandEmpty>
                    <CommandGroup>
                      {documentTypesData?.documentTypes.map(
                        (docType: DocumentType) => (
                          <CommandItem
                            key={docType.id}
                            onSelect={() => {
                              setSelectedDocumentTypes((prev) =>
                                prev.includes(docType.id)
                                  ? prev.filter((id) => id !== docType.id)
                                  : [...prev, docType.id]
                              );
                            }}
                          >
                            <Check
                              className={`mr-2 h-4 w-4 ${
                                selectedDocumentTypes.includes(docType.id)
                                  ? "opacity-100"
                                  : "opacity-0"
                              }`}
                            />
                            {docType.name}
                          </CommandItem>
                        )
                      )}
                    </CommandGroup>
                  </Command>
                </PopoverContent>
              </Popover>

              {documentTypesFailed && !documentTypesData && (
                <InlineError onRetry={refetchDocumentTypes} retrying={isRefetchingDocumentTypes}>
                  {t("documents.dialogs.create.typesLoadError")}
                </InlineError>
              )}

              {selectedDocumentTypes.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {selectedDocumentTypes.map((typeId) => {
                    const docType = documentTypesData?.documentTypes.find(
                      (dt: DocumentType) => dt.id === typeId
                    );
                    return (
                      <Badge key={typeId} variant="secondary">
                        {docType?.name || typeId}
                        <button
                          aria-label={t("documents.dialogs.create.removeType", {
                            name: docType?.name || typeId,
                          })}
                          type="button"
                          onClick={() =>
                            setSelectedDocumentTypes((prev) =>
                              prev.filter((id) => id !== typeId)
                            )
                          }
                          className="ml-2"
                          disabled={isPending}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    );
                  })}
                </div>
              )}
            </div>
          </WorkflowsFeatureGate>

          <DocumentDatesManager
            dates={documentDates}
            onChange={setDocumentDates}
            disabled={isPending}
          />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isPending}
            >
              {t("documents.dialogs.cancel")}
            </Button>
            <Button type="submit" disabled={isPending || !selectedFile}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {isUploading
                    ? t("documents.dialogs.create.uploading")
                    : t("documents.dialogs.create.creating")}
                </>
              ) : (
                t("documents.dialogs.create.submit")
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
