"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button, InlineError } from "@/components/de";
import { dialogClass, dialogTitleClass, inputClass } from "./ui";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  stepDocumentLinkErrorMessage,
  useCreateCustomerServiceFlowStepDocumentMutation,
} from "@/hooks/api/customer-service-flows/use-create-customer-service-flow-step-document.mutation";
import { useOrganization } from "@/contexts/OrganizationContext";
import { useSearchDocumentsQuery } from "@/hooks/api/documents/use-search-documents.query";
import { useListDocumentVersionsQuery } from "@/hooks/api/documents/use-list-document-versions.query";
import { useUploadFileMutation } from "@/hooks/api/storage/use-upload-file.mutation";
import {
  isNeedsFolderError,
  useUploadCustomerDocumentMutation,
} from "@/hooks/api/customers/use-upload-customer-document.mutation";
import { useCustomerQuery } from "@/hooks/api/customers/use-customer.query";
import { DocumentUploadDropzone } from "@/components/documents/documents/DocumentUploadDropzone";
import { FolderPicker } from "./FolderPicker";
import { useFolderTreeQuery } from "@/hooks/api/documents/use-folder-tree.query";

interface UploadCustomerServiceFlowStepDocumentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  customerId: string;
  customerServiceFlowId: string;
  folderId?: string | null;
  stepId: string;
  serviceFlowStepDocumentId: string;
  documentName: string;
}

export function UploadCustomerServiceFlowStepDocumentDialog({
  open,
  onOpenChange,
  organizationId,
  customerId,
  customerServiceFlowId,
  folderId,
  stepId,
  serviceFlowStepDocumentId,
  documentName,
}: UploadCustomerServiceFlowStepDocumentDialogProps) {
  const t = useTranslations();
  const [activeTab, setActiveTab] = useState<"link" | "upload">("link");
  // Linking the upload to the client is decided by the server (customers.link_documents)
  const { hasPermission } = useOrganization();
  const canUpload = hasPermission("documents.create");
  const [search, setSearch] = useState("");
  const [selectedDocumentId, setSelectedDocumentId] = useState<string>("");
  const [selectedVersionId, setSelectedVersionId] = useState<string>("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  // Set once the upload succeeded, so a failed step link can be retried without uploading again.
  const [createdDocument, setCreatedDocument] = useState<{ id: string; versionId: string } | null>(null);
  const [documentNameInput, setDocumentNameInput] = useState("");
  const [documentDescription, setDocumentDescription] = useState("");
  const [selectedFolderId, setSelectedFolderId] = useState<
    string | undefined
  >();

  const {
    data: documentsData,
    isLoading: isLoadingDocuments,
    isError: documentsFailed,
    refetch: retryDocuments,
    isRefetching: isRetryingDocuments,
  } = useSearchDocumentsQuery({
      organizationId,
      query: search,
      limit: 20,
      enabled: open && activeTab === "link" && search.length >= 3,
    });

  const {
    data: versionsData,
    isLoading: isLoadingVersions,
    isError: versionsFailed,
    refetch: retryVersions,
    isRefetching: isRetryingVersions,
  } = useListDocumentVersionsQuery({
      organizationId,
      documentId: selectedDocumentId,
      enabled: open && activeTab === "link" && !!selectedDocumentId,
    });

  // Server picks the service folder, then the client folder; ask only when neither exists
  // (or when the server says the folder it knew is gone).
  const { data: customer } = useCustomerQuery(organizationId, customerId, open);
  const [needsFolder, setNeedsFolder] = useState(false);
  const showFolderPicker = needsFolder || (!!customer && !folderId && !customer.folderId);

  const {
    data: folderTreeData,
    isError: foldersFailed,
    refetch: retryFolders,
    isRefetching: isRetryingFolders,
  } = useFolderTreeQuery({
    organizationId,
    enabled: open && activeTab === "upload" && showFolderPicker,
  });

  const linkMutation = useCreateCustomerServiceFlowStepDocumentMutation({
    organizationId,
    customerId,
    customerServiceFlowId,
    stepId,
    // Each call site shows its own error message
    silentError: true,
  });

  const uploadFileMutation = useUploadFileMutation({
    organizationId,
    folder: "documents",
  });

  const uploadDocumentMutation = useUploadCustomerDocumentMutation({
    organizationId,
    customerId,
    silent: true,
  });

  const documents = documentsData?.documents || [];
  const versions = versionsData?.versions || [];

  // Reset form when dialog opens/closes
  useEffect(() => {
    if (!open) {
      setActiveTab("link");
      setSearch("");
      setSelectedDocumentId("");
      setSelectedVersionId("");
      setSelectedFile(null);
      setDocumentNameInput("");
      setDocumentDescription("");
      setSelectedFolderId(undefined);
      setNeedsFolder(false);
      setCreatedDocument(null);
    }
  }, [open]);

  // Set document name from file when file is selected
  useEffect(() => {
    if (selectedFile && !documentNameInput) {
      const nameWithoutExt = selectedFile.name.replace(/\.[^/.]+$/, "");
      setDocumentNameInput(nameWithoutExt);
    }
  }, [selectedFile, documentNameInput]);

  const handleLinkSubmit = () => {
    if (selectedDocumentId && selectedVersionId) {
      linkMutation.mutate(
        {
          serviceFlowStepDocumentId,
          documentId: selectedDocumentId,
          versionId: selectedVersionId,
        },
        {
          onSuccess: () => {
            onOpenChange(false);
          },
          onError: (error) => {
            toast.error(stepDocumentLinkErrorMessage(error, t("customers.serviceFlows.toast.docLinkError")));
          },
        }
      );
    }
  };

  const handleUploadSubmit = async () => {
    if (!selectedFile || !documentNameInput || (showFolderPicker && !selectedFolderId)) {
      return;
    }

    try {
      let document = createdDocument;
      if (!document) {
        // Step 1: Upload file
        const uploadResult = await uploadFileMutation.mutateAsync(selectedFile);

        // Step 2: Create the document in the service/client folder (linked to the client when allowed)
        const created = await uploadDocumentMutation.mutateAsync({
          name: documentNameInput,
          description: documentDescription || undefined,
          storageFileId: uploadResult.id,
          customerServiceFlowId,
          folderId: showFolderPicker ? selectedFolderId : undefined,
        });
        document = { id: created.id, versionId: created.versionId };
        setCreatedDocument(document);
      }

      // Step 3: Link document to step
      linkMutation.mutate(
        {
          serviceFlowStepDocumentId,
          documentId: document.id,
          versionId: document.versionId,
        },
        {
          onSuccess: () => {
            onOpenChange(false);
          },
          onError: () => {
            toast.error(t("customers.customerFlows.stepUpload.savedNotLinked"));
          },
        }
      );
    } catch (error) {
      if (isNeedsFolderError(error)) setNeedsFolder(true);
      // Other errors are handled by mutations
    }
  };

  const handleClose = () => {
    if (
      !linkMutation.isPending &&
      !uploadFileMutation.isPending &&
      !uploadDocumentMutation.isPending
    ) {
      onOpenChange(false);
    }
  };

  const isPending =
    linkMutation.isPending ||
    uploadFileMutation.isPending ||
    uploadDocumentMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className={`${dialogClass} sm:max-w-[600px] max-h-[90vh] flex flex-col gap-0 p-0`}>
        <DialogHeader className="px-6 pt-6 pb-4 border-b flex-shrink-0">
          <DialogTitle className={dialogTitleClass}>{t("customers.customerFlows.stepUpload.title", { name: documentName })}
          </DialogTitle>
          <DialogDescription>
            {t("customers.customerFlows.stepUpload.description")}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 flex flex-col overflow-hidden min-h-0">
          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as "link" | "upload")}
            className="flex flex-col flex-1 overflow-hidden"
          >
            <div className="px-6 pt-4 flex-shrink-0">
              <TabsList className={`grid w-full ${canUpload ? "grid-cols-2" : "grid-cols-1"}`}>
                <TabsTrigger value="link">{t("customers.customerFlows.stepUpload.tabLink")}</TabsTrigger>
                {canUpload && <TabsTrigger value="upload">{t("customers.customerFlows.stepUpload.tabUpload")}</TabsTrigger>}
              </TabsList>
            </div>

            <TabsContent
              value="link"
              className="flex-1 flex flex-col overflow-hidden mt-4 px-6 pb-4"
            >
              <div className="space-y-2 flex-shrink-0">
                <Label>{t("customers.linkDialog.search")}</Label>
                <Input
 className={inputClass}
                  placeholder={t("customers.linkDialog.searchPlaceholder")}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  disabled={isPending}
                />
              </div>

              <div className="flex-1 overflow-y-auto min-h-0 mt-4">
                {selectedDocumentId ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between flex-shrink-0">
                      <Label>{t("customers.customerFlows.stepUpload.pickVersion")}</Label>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedDocumentId("");
                          setSelectedVersionId("");
                        }}
                        disabled={isPending}
                      >
                        {t("customers.customerFlows.stepUpload.changeDocument")}
                      </Button>
                    </div>
                    <div className="max-h-full overflow-y-auto space-y-2 border rounded-md p-2">
                      {isLoadingVersions ? (
                        <div className="space-y-2">
                          <Skeleton className="h-12 w-full" />
                          <Skeleton className="h-12 w-full" />
                        </div>
                      ) : versionsFailed ? (
                        <InlineError onRetry={retryVersions} retrying={isRetryingVersions}>
                          {t("customers.customerFlows.stepUpload.versionsError")}
                        </InlineError>
                      ) : versions.length > 0 ? (
                        versions.map((version) => (
                          <div
                            key={version.id}
                            className={`p-2 border rounded cursor-pointer transition-colors ${
                              selectedVersionId === version.id
                                ? "border-de-brand bg-de-brand-soft"
                                : "hover:bg-de-surface-hover"
                            }`}
                            onClick={() => setSelectedVersionId(version.id)}
                          >
                            <p className="font-medium text-sm">
                              {t("customers.customerFlows.stepUpload.version", { number: version.versionNumber })}
                            </p>
                            <p className="text-xs text-de-ink-muted">
                              {version.storageFile?.mimeType || "—"}
                            </p>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-de-ink-muted text-center py-4">
                          {t("customers.customerFlows.stepUpload.noVersions")}
                        </p>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {isLoadingDocuments ? (
                      <div className="space-y-2">
                        <Skeleton className="h-12 w-full" />
                        <Skeleton className="h-12 w-full" />
                      </div>
                    ) : search.length >= 3 && documentsFailed ? (
                      <InlineError onRetry={retryDocuments} retrying={isRetryingDocuments}>
                        {t("customers.linkDialog.searchError")}
                      </InlineError>
                    ) : search.length >= 3 && documents.length > 0 ? (
                      documents.map((doc) => (
                        <div
                          key={doc.id}
                          className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                            selectedDocumentId === doc.id
                              ? "border-de-brand bg-de-brand-soft"
                              : "hover:bg-de-surface-hover"
                          }`}
                          onClick={() => setSelectedDocumentId(doc.id)}
                        >
                          <p className="font-medium">{doc.name}</p>
                          <p className="text-sm text-de-ink-muted">
                            {doc.latestVersion?.mimeType || "—"}
                          </p>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-de-ink-muted text-center py-4">
                        {search.length > 0 && search.length < 3
                          ? t("customers.linkDialog.minChars")
                          : search.length >= 3
                            ? t("customers.linkDialog.noResults")
                            : t("customers.linkDialog.prompt")}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </TabsContent>

            {canUpload && (
              <TabsContent
                value="upload"
                className="flex-1 flex flex-col overflow-hidden mt-4 px-6 pb-4"
              >
                {showFolderPicker && (
                  <div className="space-y-2 flex-shrink-0">
                    <Label>
                      {t("customers.uploadDialog.selectFolder")} <span className="text-de-danger">*</span>
                    </Label>
                    <div className="border rounded-md p-2 max-h-[200px] overflow-y-auto">
                      {folderTreeData ? (
                        <FolderPicker
                          nodes={folderTreeData}
                          selectedId={selectedFolderId}
                          onSelect={setSelectedFolderId}
                        />
                      ) : foldersFailed ? (
                        <InlineError onRetry={retryFolders} retrying={isRetryingFolders}>
                          {t("customers.uploadDialog.foldersError")}
                        </InlineError>
                      ) : (
                        <Skeleton className="h-32 w-full" />
                      )}
                    </div>
                    {selectedFolderId && (
                      <p className="text-xs text-de-ink-muted">
                        {t("customers.customerFlows.stepUpload.folderSelected")}
                      </p>
                    )}
                  </div>
                )}

                <div className={`space-y-2 flex-shrink-0 ${showFolderPicker ? "mt-4" : ""}`}>
                  <Label>
                    {t("customers.uploadDialog.file")} <span className="text-de-danger">*</span>
                  </Label>
                  <DocumentUploadDropzone
                    file={selectedFile}
                    onFileSelect={(f) => {
                      setSelectedFile(f);
                      setCreatedDocument(null);
                    }}
                    disabled={isPending}
                  />
                </div>

                <div className="space-y-2 flex-shrink-0 mt-4">
                  <Label htmlFor="upload-name">
                    {t("customers.uploadDialog.name")} <span className="text-de-danger">*</span>
                  </Label>
                  <Input
   className={inputClass}
                    id="upload-name"
                    placeholder={t("customers.uploadDialog.namePlaceholder")}
                    value={documentNameInput}
                    onChange={(e) => setDocumentNameInput(e.target.value)}
                    disabled={isPending}
                  />
                </div>

                <div className="space-y-2 flex-shrink-0 mt-4">
                  <Label htmlFor="upload-description">{t("customers.uploadDialog.descriptionLabel")}</Label>
                  <Textarea
                    id="upload-description"
                    placeholder={t("customers.uploadDialog.descriptionPlaceholder")}
                    rows={3}
                    value={documentDescription}
                    onChange={(e) => setDocumentDescription(e.target.value)}
                    disabled={isPending}
                  />
                </div>
              </TabsContent>
            )}
          </Tabs>
        </div>

        <DialogFooter className="px-6 py-4 border-t flex-shrink-0">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={isPending}
          >
            {t("customers.uploadDialog.cancel")}
          </Button>
          <Button
            variant="primary"
            onClick={
              activeTab === "link" ? handleLinkSubmit : handleUploadSubmit
            }
            disabled={
              isPending ||
              (activeTab === "link"
                ? !selectedDocumentId || !selectedVersionId
                : !selectedFile || !documentNameInput || (showFolderPicker && !selectedFolderId))
            }
          >
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {activeTab === "link" ? t("customers.linkDialog.submit") : t("customers.uploadDialog.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
