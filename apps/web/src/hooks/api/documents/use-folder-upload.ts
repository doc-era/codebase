import { useState, useCallback, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import {
  FolderItem,
  FileItem,
  UploadProgress,
  UploadResult,
  TreeNode,
} from "@/types/document";
import { useCreateFolderMutation } from "./use-create-folder.mutation";
import { useUploadFileMutation } from "../storage/use-upload-file.mutation";
import { useCreateDocumentMutation } from "./use-create-document.mutation";
import {
  generateUniqueName,
  getFolderIdFromPath,
  getUploadErrorMessage,
  UploadReportError,
  runWithConcurrency,
} from "@/utils/folder-upload-helpers";
import { buildFolderTreeQueryKey } from "./use-folder-tree.query";

const CONCURRENT_UPLOADS = 3;

interface UseFolderUploadParams {
  organizationId: string;
  parentFolderId?: string;
  departmentIds?: string[];
  onProgress?: (progress: UploadProgress) => void;
  onComplete?: (result: UploadResult) => void;
}

interface UploadState {
  folders: FolderItem[];
  files: FileItem[];
  progress: UploadProgress;
  isUploading: boolean;
  isCancelled: boolean;
  result?: UploadResult;
}

export function useFolderUpload({
  organizationId,
  parentFolderId,
  departmentIds,
  onProgress,
  onComplete,
}: UseFolderUploadParams) {
  const queryClient = useQueryClient();
  const t = useTranslations();
  const [state, setState] = useState<UploadState>({
    folders: [],
    files: [],
    progress: {
      totalFolders: 0,
      completedFolders: 0,
      totalFiles: 0,
      completedFiles: 0,
      failedFiles: 0,
    },
    isUploading: false,
    isCancelled: false,
  });

  const createFolderMutation = useCreateFolderMutation({ organizationId });
  const uploadFileMutation = useUploadFileMutation({
    organizationId,
    folder: "documents",
  });
  const createDocumentMutation = useCreateDocumentMutation({ organizationId });

  const cancelledRef = useRef(false);
  const folderIdMapRef = useRef<Map<string, string>>(new Map());
  const errorsRef = useRef<UploadResult["errors"]>([]);

  /**
   * Get existing folder and document names in a specific folder
   */
  const getExistingNames = useCallback(
    async (
      folderId?: string
    ): Promise<{ folders: string[]; documents: string[] }> => {
      try {
        // Get folder tree from cache
        const treeData = queryClient.getQueryData<TreeNode[]>(
          buildFolderTreeQueryKey(organizationId)
        );

        if (!treeData) {
          return { folders: [], documents: [] };
        }

        // Find the folder in tree
        const findFolder = (
          nodes: TreeNode[],
          id?: string
        ): TreeNode | null => {
          if (!id) {
            // Root level - return a virtual root with all top-level nodes
            return {
              id: "root",
              name: "root",
              type: "folder",
              description: null,
              departments: [],
              children: nodes,
              createdBy: null,
              createdAt: "",
              updatedAt: "",
            };
          }

          for (const node of nodes) {
            if (node.id === id) return node;
            if (node.children) {
              const found = findFolder(node.children, id);
              if (found) return found;
            }
          }
          return null;
        };

        const folder = findFolder(treeData, folderId);
        if (!folder || !folder.children) {
          return { folders: [], documents: [] };
        }

        const folderNames = folder.children
          .filter((n) => n.type === "folder")
          .map((n) => n.name);
        const documentNames = folder.children
          .filter((n) => n.type === "document")
          .map((n) => n.name);

        return { folders: folderNames, documents: documentNames };
      } catch (error) {
        console.error("Error getting existing names:", error);
        return { folders: [], documents: [] };
      }
    },
    [organizationId, queryClient]
  );

  /**
   * Start the upload process
   */
  const startUpload = useCallback(
    async (
      folders: FolderItem[],
      files: FileItem[],
      rootFolderName: string
    ) => {
      // Reset state
      cancelledRef.current = false;
      folderIdMapRef.current.clear();
      errorsRef.current = [];

      const initialProgress: UploadProgress = {
        totalFolders: folders.length + 1, // +1 for root folder
        completedFolders: 0,
        totalFiles: files.length,
        completedFiles: 0,
        failedFiles: 0,
      };

      setState({
        folders: [...folders],
        files: [...files],
        progress: initialProgress,
        isUploading: true,
        isCancelled: false,
      });

      // Progress of this run; merged into state so totals are never lost
      let progress = initialProgress;
      const reportProgress = (
        patch: Partial<UploadProgress>,
        extra?: Partial<Pick<UploadState, "folders" | "files">>
      ) => {
        progress = { ...progress, ...patch };
        setState((prev) => ({
          ...prev,
          ...extra,
          progress: { ...prev.progress, ...patch },
        }));
        onProgress?.(progress);
      };

      /**
       * Create a folder under `parentId`, renaming it if the name is taken
       */
      const createUniqueFolder = async (name: string, parentId?: string) => {
        const existingNames = await getExistingNames(parentId);
        return createFolderMutation.mutateAsync({
          name: generateUniqueName(name, existingNames.folders),
          description: undefined,
          parentFolderId: parentId,
          departmentIds,
        });
      };

      /**
       * Create subfolders sequentially (parents always come before children)
       */
      const createSubfolders = async (
        foldersToCreate: FolderItem[],
        rootFolderId: string | undefined
      ) => {
        const updatedFolders = [...foldersToCreate];
        let completedCount = 1; // Start at 1 because root folder is already created

        for (const folder of updatedFolders) {
          if (cancelledRef.current) break;

          folder.status = "uploading";
          setState((prev) => ({ ...prev, folders: [...updatedFolders] }));

          try {
            // Top-level folders go into the root folder we just created
            const parentId = folder.parentPath
              ? folderIdMapRef.current.get(folder.parentPath)
              : rootFolderId;

            const result = await createUniqueFolder(folder.name, parentId);

            folderIdMapRef.current.set(folder.path, result.id);
            folder.status = "success";
            folder.folderId = result.id;

            completedCount++;
            reportProgress(
              { completedFolders: completedCount },
              { folders: [...updatedFolders] }
            );
          } catch (error) {
            const errorMessage = getUploadErrorMessage(
              error,
              "documents.upload.report.folderFailed"
            );
            folder.status = "error";
            folder.error = errorMessage;
            errorsRef.current.push({
              item: {
                key: "documents.upload.report.folder",
                params: { name: folder.name },
              },
              error: errorMessage,
            });

            setState((prev) => ({ ...prev, folders: [...updatedFolders] }));
          }
        }

        return updatedFolders;
      };

      /**
       * Upload one file to storage and create its document record
       */
      const uploadFileItem = async (
        fileItem: FileItem,
        rootFolderId: string | undefined
      ) => {
        const folderId = getFolderIdFromPath(
          fileItem.folderPath,
          folderIdMapRef.current,
          rootFolderId
        );

        const existingNames = await getExistingNames(folderId);
        const nameWithoutExt = fileItem.name.replace(/\.[^/.]+$/, "");
        const uniqueName = generateUniqueName(
          nameWithoutExt,
          existingNames.documents
        );

        const uploadResult = await uploadFileMutation.mutateAsync(
          fileItem.file
        );

        return createDocumentMutation.mutateAsync({
          name: uniqueName,
          description: undefined,
          folderId,
          departmentIds,
          storageFileId: uploadResult.id,
        });
      };

      /**
       * Upload files in parallel with controlled concurrency
       */
      const uploadFiles = async (
        filesToUpload: FileItem[],
        rootFolderId: string | undefined
      ) => {
        const updatedFiles = [...filesToUpload];
        let completedCount = 0;
        let failedCount = 0;

        await runWithConcurrency(
          updatedFiles.length,
          CONCURRENT_UPLOADS,
          () => cancelledRef.current,
          async (index) => {
            if (cancelledRef.current) return;

            const fileItem = updatedFiles[index];
            fileItem.status = "uploading";
            fileItem.progress = 0;

            setState((prev) => ({
              ...prev,
              files: [...updatedFiles],
              progress: { ...prev.progress, currentFile: fileItem.name },
            }));

            try {
              const document = await uploadFileItem(fileItem, rootFolderId);
              fileItem.status = "success";
              fileItem.documentId = document.id;
              fileItem.progress = 100;
              completedCount++;
            } catch (error) {
              const errorMessage = getUploadErrorMessage(
                error,
                "documents.upload.report.fileFailed"
              );
              fileItem.status = "error";
              fileItem.error = errorMessage;
              errorsRef.current.push({
                item: {
                  key: "documents.upload.report.file",
                  params: { name: fileItem.name },
                },
                error: errorMessage,
              });
              failedCount++;
            }

            reportProgress(
              { completedFiles: completedCount, failedFiles: failedCount },
              { files: [...updatedFiles] }
            );
          }
        );

        return updatedFiles;
      };

      try {
        // Step 1: Create root folder
        let rootFolderId: string | undefined;

        try {
          const rootFolder = await createUniqueFolder(
            rootFolderName,
            parentFolderId
          );
          rootFolderId = rootFolder.id;

          reportProgress({ completedFolders: 1 });
        } catch (error) {
          errorsRef.current.push({
            item: {
              key: "documents.upload.report.rootFolder",
              params: { name: rootFolderName },
            },
            error: getUploadErrorMessage(
              error,
              "documents.upload.report.rootFolderFailed"
            ),
          });
          throw new UploadReportError("documents.upload.report.rootFolderAbort");
        }

        if (cancelledRef.current) {
          throw new UploadReportError("documents.upload.report.cancelledByUser");
        }

        // Step 2: Create subfolders sequentially inside the root folder
        const createdFolders = await createSubfolders(
          folders.map((folder) => ({ ...folder })),
          rootFolderId
        );

        if (cancelledRef.current) {
          throw new UploadReportError("documents.upload.report.cancelledByUser");
        }

        // Step 3: Upload files in parallel (root-level files go into the root folder)
        const uploadedFiles = await uploadFiles(
          files.map((file) => ({ ...file })),
          rootFolderId
        );

        // Generate result
        const result: UploadResult = {
          success: errorsRef.current.length === 0,
          totalFolders: folders.length + 1, // +1 for root folder
          createdFolders:
            1 + createdFolders.filter((f) => f.status === "success").length, // +1 for root folder
          totalFiles: files.length,
          uploadedFiles: uploadedFiles.filter((f) => f.status === "success")
            .length,
          failedFiles: uploadedFiles.filter((f) => f.status === "error").length,
          errors: errorsRef.current,
        };

        setState((prev) => ({
          ...prev,
          isUploading: false,
          result,
        }));

        // Invalidate queries to refresh tree
        queryClient.invalidateQueries({
          queryKey: ["organizations", organizationId, "folders"],
        });
        queryClient.invalidateQueries({
          queryKey: ["organizations", organizationId, "folders", "tree"],
        });

        onComplete?.(result);

        if (result.success) {
          toast.success(t("documents.upload.success"));
        } else if (result.uploadedFiles > 0) {
          toast.warning(
            t("documents.upload.partial", { count: result.failedFiles })
          );
        } else {
          toast.error(t("documents.upload.failed"));
        }

        return result;
      } catch (error) {
        const reason = getUploadErrorMessage(
          error,
          "documents.upload.report.unknown"
        );
        const errorResult: UploadResult = {
          success: false,
          totalFolders: folders.length + 1, // +1 for root folder
          createdFolders:
            folders.filter((f) => f.status === "success").length + 1, // +1 for root if it was created
          totalFiles: files.length,
          uploadedFiles: files.filter((f) => f.status === "success").length,
          failedFiles: files.filter((f) => f.status === "error").length,
          errors: [
            ...errorsRef.current,
            { item: { key: "documents.upload.report.general" }, error: reason },
          ],
        };

        setState((prev) => ({
          ...prev,
          isUploading: false,
          isCancelled: cancelledRef.current,
          result: errorResult,
        }));

        onComplete?.(errorResult);
        toast.error(t("documents.upload.errorDuring"));

        return errorResult;
      }
    },
    [
      createFolderMutation,
      uploadFileMutation,
      createDocumentMutation,
      departmentIds,
      getExistingNames,
      onComplete,
      onProgress,
      organizationId,
      parentFolderId,
      queryClient,
      t,
    ]
  );

  /**
   * Cancel the upload
   */
  const cancel = useCallback(() => {
    cancelledRef.current = true;
    setState((prev) => ({
      ...prev,
      isCancelled: true,
    }));
    toast.info(t("documents.upload.cancelled"));
  }, [t]);

  return {
    ...state,
    startUpload,
    cancel,
  };
}
