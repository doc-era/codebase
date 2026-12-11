"use client";

import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import type { Translate } from "@/i18n/translate";
import * as z from "zod";
import { Loader2, FolderPlus, Upload } from "lucide-react";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCurrentMemberDepartmentsQuery } from "@/hooks/api/organizations/departments/use-current-member-departments.query";
import { useCreateFolderMutation } from "@/hooks/api/documents/use-create-folder.mutation";
import { useFolderUpload } from "@/hooks/api/documents/use-folder-upload";
import { FolderUploadDropzone } from "../FolderUploadDropzone";
import { FolderUploadProgressDialog } from "../FolderUploadProgressDialog";
import { FolderItem, FileItem } from "@/types/document";

function makeCreateFolderSchema(t: Translate) {
  return z.object({
    name: z
      .string()
      .min(1, t("documents.dialogs.fields.nameRequired"))
      .max(255, t("documents.dialogs.fields.nameTooLong")),
    description: z.string().optional(),
  });
}

type CreateFolderFormData = z.infer<ReturnType<typeof makeCreateFolderSchema>>;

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
  const t = useTranslations();
  const createFolderSchema = useMemo(() => makeCreateFolderSchema(t), [t]);
  const [selectedDepartments, setSelectedDepartments] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<"create" | "upload">("create");
  const [selectedFolderData, setSelectedFolderData] = useState<{
    folders: FolderItem[];
    files: FileItem[];
    rootFolderName: string;
  } | null>(null);
  const [progressDialogOpen, setProgressDialogOpen] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<CreateFolderFormData>({
    resolver: zodResolver(createFolderSchema),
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

  const createMutation = useCreateFolderMutation({ organizationId });
  const folderUpload = useFolderUpload({
    organizationId,
    parentFolderId,
    departmentIds:
      selectedDepartments.length > 0 ? selectedDepartments : undefined,
    onComplete: (result) => {
      if (result.success || result.uploadedFiles > 0) {
        // Close dialogs after successful upload
        setTimeout(() => {
          setProgressDialogOpen(false);
          onOpenChange(false);
          // Reset state
          setSelectedFolderData(null);
          setSelectedDepartments([]);
          setActiveTab("create");
        }, 2000);
      }
    },
  });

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

  const handleStartUpload = async () => {
    if (!selectedFolderData) return;

    setProgressDialogOpen(true);
    await folderUpload.startUpload(
      selectedFolderData.folders,
      selectedFolderData.files,
      selectedFolderData.rootFolderName
    );
  };

  const handleClose = () => {
    if (!createMutation.isPending && !folderUpload.isUploading) {
      reset();
      setSelectedDepartments([]);
      setSelectedFolderData(null);
      setActiveTab("create");
      onOpenChange(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FolderPlus className="h-5 w-5" />
              {t("documents.folders.create.title")}
            </DialogTitle>
            <DialogDescription>
              {t("documents.folders.create.description")}
            </DialogDescription>
          </DialogHeader>

          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as "create" | "upload")}
          >
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="create" className="flex items-center gap-2">
                <FolderPlus className="h-4 w-4" />
                {t("documents.folders.create.tabCreate")}
              </TabsTrigger>
              <TabsTrigger value="upload" className="flex items-center gap-2">
                <Upload className="h-4 w-4" />
                {t("documents.folders.create.tabUpload")}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="create" className="space-y-4 mt-4">
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                {createMutation.isError && (
                  <Alert variant="destructive">
                    <AlertDescription>
                      {t("documents.folders.create.error")}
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
                  />
                  {errors.name && (
                    <p className="text-sm text-destructive">
                      {errors.name.message}
                    </p>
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
                      {t("documents.folders.create.departmentsHint")}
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
                              checked={selectedDepartments.includes(
                                department.id
                              )}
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
                    {t("documents.dialogs.cancel")}
                  </Button>
                  <Button type="submit" disabled={createMutation.isPending}>
                    {createMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {t("documents.folders.create.creating")}
                      </>
                    ) : (
                      t("documents.folders.create.submit")
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </TabsContent>

            <TabsContent value="upload" className="space-y-4 mt-4">
              <div className="space-y-4">
                <FolderUploadDropzone
                  onFolderSelect={setSelectedFolderData}
                  disabled={folderUpload.isUploading}
                />

                {(isLoadingDepartments ||
                  departmentsLoadFailed ||
                  (departmentsData?.departments &&
                    departmentsData.departments.length > 0)) && (
                  <div className="space-y-3">
                    <Label>{t("documents.dialogs.fields.departments")}</Label>
                    <p className="text-xs text-muted-foreground">
                      {t("documents.folders.create.departmentsHintUpload")}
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
                              id={`upload-${department.id}`}
                              checked={selectedDepartments.includes(
                                department.id
                              )}
                              onCheckedChange={() =>
                                handleToggleDepartment(department.id)
                              }
                              disabled={folderUpload.isUploading}
                            />
                            <Label
                              htmlFor={`upload-${department.id}`}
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
                    disabled={folderUpload.isUploading}
                  >
                    {t("documents.dialogs.cancel")}
                  </Button>
                  <Button
                    type="button"
                    onClick={handleStartUpload}
                    disabled={!selectedFolderData || folderUpload.isUploading}
                  >
                    {folderUpload.isUploading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {t("documents.folders.create.uploading")}
                      </>
                    ) : (
                      <>
                        <Upload className="mr-2 h-4 w-4" />
                        {t("documents.folders.create.startUpload")}
                      </>
                    )}
                  </Button>
                </DialogFooter>
              </div>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      <FolderUploadProgressDialog
        open={progressDialogOpen}
        onOpenChange={setProgressDialogOpen}
        folders={folderUpload.folders}
        files={folderUpload.files}
        progress={folderUpload.progress}
        isUploading={folderUpload.isUploading}
        result={folderUpload.result}
        onCancel={folderUpload.cancel}
      />
    </>
  );
}
