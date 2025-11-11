import { useState, useCallback, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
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
} from "@/utils/folder-upload-helpers";
import { buildFolderTreeQueryKey } from "./use-folder-tree.query";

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
  const errorsRef = useRef<Array<{ item: string; error: string }>>([]);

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
              createdBy: { id: "", firstName: "", lastName: "", email: "" },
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
   * Create folders sequentially
   */
  const _createFolders = useCallback(
    async (folders: FolderItem[]) => {
      const updatedFolders = [...folders];

      for (let i = 0; i < updatedFolders.length; i++) {
        if (cancelledRef.current) break;

        const folder = updatedFolders[i];
        folder.status = "uploading";

        setState((prev) => ({
          ...prev,
          folders: [...updatedFolders],
        }));

        try {
          // Get parent folder ID
          const parentId = folder.parentPath
            ? folderIdMapRef.current.get(folder.parentPath)
            : parentFolderId;

          // Get existing names in parent folder
          const existingNames = await getExistingNames(parentId);

          // Generate unique name
          const uniqueName = generateUniqueName(
            folder.name,
            existingNames.folders
          );

          // Create folder
          const result = await createFolderMutation.mutateAsync({
            name: uniqueName,
            description: undefined,
            parentFolderId: parentId,
            departmentIds,
          });

          // Store folder ID mapping
          folderIdMapRef.current.set(folder.path, result.id);

          // Update folder status
          folder.status = "success";
          folder.folderId = result.id;

          const newProgress = {
            ...state.progress,
            completedFolders: i + 1,
          };

          setState((prev) => ({
            ...prev,
            folders: [...updatedFolders],
            progress: newProgress,
          }));

          onProgress?.(newProgress);
        } catch (error) {
          folder.status = "error";
          const err = error as {
            response?: { data?: { message?: string } };
            message?: string;
          };
          const errorMessage =
            err.response?.data?.message || err.message || "Erro ao criar pasta";
          folder.error = errorMessage;

          errorsRef.current.push({
            item: `Pasta: ${folder.name}`,
            error: errorMessage,
          });

          setState((prev) => ({
            ...prev,
            folders: [...updatedFolders],
          }));
        }
      }

      return updatedFolders;
    },
    [
      createFolderMutation,
      departmentIds,
      getExistingNames,
      onProgress,
      parentFolderId,
      state.progress,
    ]
  );

  /**
   * Upload a single file
   */
  const uploadSingleFile = useCallback(
    async (fileItem: FileItem, index: number, allFiles: FileItem[]) => {
      if (cancelledRef.current) return;

      fileItem.status = "uploading";
      fileItem.progress = 0;

      const updatedFiles = [...allFiles];
      updatedFiles[index] = { ...fileItem };

      setState((prev) => ({
        ...prev,
        files: updatedFiles,
        progress: {
          ...prev.progress,
          currentFile: fileItem.name,
        },
      }));

      try {
        // Get folder ID for this file
        const folderId = getFolderIdFromPath(
          fileItem.folderPath,
          folderIdMapRef.current,
          parentFolderId
        );

        // Get existing document names
        const existingNames = await getExistingNames(folderId);

        // Generate unique document name
        const nameWithoutExt = fileItem.name.replace(/\.[^/.]+$/, "");
        const uniqueName = generateUniqueName(
          nameWithoutExt,
          existingNames.documents
        );

        // Upload file to storage
        const uploadResult = await uploadFileMutation.mutateAsync(
          fileItem.file
        );

        // Create document
        const document = await createDocumentMutation.mutateAsync({
          name: uniqueName,
          description: undefined,
          folderId,
          departmentIds,
          storageFileId: uploadResult.id,
        });

        fileItem.status = "success";
        fileItem.documentId = document.id;
        fileItem.progress = 100;

        return true;
      } catch (error) {
        fileItem.status = "error";
        const err = error as {
          response?: { data?: { message?: string } };
          message?: string;
        };
        const errorMessage =
          err.response?.data?.message || err.message || "Erro ao fazer upload";
        fileItem.error = errorMessage;

        errorsRef.current.push({
          item: `Arquivo: ${fileItem.name}`,
          error: errorMessage,
        });

        return false;
      }
    },
    [
      createDocumentMutation,
      departmentIds,
      getExistingNames,
      parentFolderId,
      uploadFileMutation,
    ]
  );

  /**
   * Upload files in parallel with controlled concurrency
   */
  const _uploadFiles = useCallback(
    async (files: FileItem[]) => {
      const CONCURRENT_UPLOADS = 3;
      const updatedFiles = [...files];
      let completedCount = 0;
      let failedCount = 0;

      // Create queue
      const queue = files.map((_, index) => index);
      const inProgress = new Set<Promise<void>>();

      while (queue.length > 0 || inProgress.size > 0) {
        if (cancelledRef.current) break;

        // Start new uploads up to concurrency limit
        while (inProgress.size < CONCURRENT_UPLOADS && queue.length > 0) {
          const index = queue.shift()!;
          const fileItem = updatedFiles[index];

          const promise = uploadSingleFile(fileItem, index, updatedFiles).then(
            (success) => {
              if (success) {
                completedCount++;
              } else {
                failedCount++;
              }

              const newProgress = {
                ...state.progress,
                completedFiles: completedCount,
                failedFiles: failedCount,
              };

              setState((prev) => ({
                ...prev,
                files: [...updatedFiles],
                progress: newProgress,
              }));

              onProgress?.(newProgress);

              inProgress.delete(promise);
            }
          );

          inProgress.add(promise);
        }

        // Wait for at least one to complete
        if (inProgress.size > 0) {
          await Promise.race(inProgress);
        }
      }

      return updatedFiles;
    },
    [onProgress, state.progress, uploadSingleFile]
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

      try {
        // Step 1: Create root folder
        let rootFolderId: string | undefined = parentFolderId;

        try {
          // Get existing names in parent folder
          const existingNames = await getExistingNames(parentFolderId);

          // Generate unique name for root folder
          const uniqueRootName = generateUniqueName(
            rootFolderName,
            existingNames.folders
          );

          // Create root folder
          const rootFolder = await createFolderMutation.mutateAsync({
            name: uniqueRootName,
            description: undefined,
            parentFolderId: parentFolderId,
            departmentIds,
          });

          rootFolderId = rootFolder.id;

          // Update progress
          setState((prev) => ({
            ...prev,
            progress: {
              ...prev.progress,
              completedFolders: 1,
            },
          }));

          onProgress?.({
            ...initialProgress,
            completedFolders: 1,
          });
        } catch (error) {
          const err = error as {
            response?: { data?: { message?: string } };
            message?: string;
          };
          errorsRef.current.push({
            item: `Pasta raiz: ${rootFolderName}`,
            error:
              err.response?.data?.message ||
              err.message ||
              "Erro ao criar pasta raiz",
          });
          throw new Error("Falha ao criar pasta raiz");
        }

        if (cancelledRef.current) {
          throw new Error("Upload cancelado pelo usuário");
        }

        // Step 2: Create subfolders sequentially (using rootFolderId as parent)
        // Update folder items to use root folder as parent for top-level items
        const updatedFolders = folders.map((folder) => ({
          ...folder,
          // If folder has no parent, it should be placed in the root folder
          parentPath: folder.parentPath === null ? null : folder.parentPath,
        }));

        // Temporarily override parentFolderId for createFolders
        const tempCreateFolders = async (foldersToCreate: FolderItem[]) => {
          const updatedFolders = [...foldersToCreate];
          let completedCount = 1; // Start at 1 because root folder is already created

          for (let i = 0; i < updatedFolders.length; i++) {
            if (cancelledRef.current) break;

            const folder = updatedFolders[i];
            folder.status = "uploading";

            setState((prev) => ({
              ...prev,
              folders: [...updatedFolders],
            }));

            try {
              // Get parent folder ID
              // If folder has no parentPath, use the root folder we just created
              const parentId = folder.parentPath
                ? folderIdMapRef.current.get(folder.parentPath)
                : rootFolderId;

              // Get existing names in parent folder
              const existingNames = await getExistingNames(parentId);

              // Generate unique name
              const uniqueName = generateUniqueName(
                folder.name,
                existingNames.folders
              );

              // Create folder
              const result = await createFolderMutation.mutateAsync({
                name: uniqueName,
                description: undefined,
                parentFolderId: parentId,
                departmentIds,
              });

              // Store folder ID mapping
              folderIdMapRef.current.set(folder.path, result.id);

              // Update folder status
              folder.status = "success";
              folder.folderId = result.id;

              completedCount++;
              const newProgress = {
                ...state.progress,
                completedFolders: completedCount,
              };

              setState((prev) => ({
                ...prev,
                folders: [...updatedFolders],
                progress: newProgress,
              }));

              onProgress?.(newProgress);
            } catch (error) {
              folder.status = "error";
              const err = error as {
                response?: { data?: { message?: string } };
                message?: string;
              };
              const errorMessage =
                err.response?.data?.message ||
                err.message ||
                "Erro ao criar pasta";
              folder.error = errorMessage;

              errorsRef.current.push({
                item: `Pasta: ${folder.name}`,
                error: errorMessage,
              });

              setState((prev) => ({
                ...prev,
                folders: [...updatedFolders],
              }));
            }
          }

          return updatedFolders;
        };

        const createdFolders = await tempCreateFolders(updatedFolders);

        if (cancelledRef.current) {
          throw new Error("Upload cancelado pelo usuário");
        }

        // Step 3: Upload files in parallel (using rootFolderId for root-level files)
        // Update file items to use root folder for files in the root
        const updatedFiles = files.map((file) => {
          // Check if file is in root (folderPath equals the root folder name)
          const pathParts = file.folderPath.split("/");
          if (pathParts.length === 1) {
            // Root level file - update to use root folder
            return {
              ...file,
              folderPath: file.folderPath, // Keep the original path for lookup
            };
          }
          return file;
        });

        // Temporarily update uploadSingleFile to use rootFolderId
        const tempUploadFiles = async (filesToUpload: FileItem[]) => {
          const CONCURRENT_UPLOADS = 3;
          const updatedFiles = [...filesToUpload];
          let completedCount = 0;
          let failedCount = 0;

          // Create queue
          const queue = filesToUpload.map((_, index) => index);
          const inProgress = new Set<Promise<void>>();

          while (queue.length > 0 || inProgress.size > 0) {
            if (cancelledRef.current) break;

            // Start new uploads up to concurrency limit
            while (inProgress.size < CONCURRENT_UPLOADS && queue.length > 0) {
              const index = queue.shift()!;
              const fileItem = updatedFiles[index];

              const uploadTask = (async () => {
                if (cancelledRef.current) return;

                fileItem.status = "uploading";
                fileItem.progress = 0;

                setState((prev) => ({
                  ...prev,
                  files: [...updatedFiles],
                  progress: {
                    ...prev.progress,
                    currentFile: fileItem.name,
                  },
                }));

                try {
                  // Get folder ID for this file
                  // If file is in root folder, use rootFolderId
                  const pathParts = fileItem.folderPath.split("/");
                  let folderId: string | undefined;

                  if (pathParts.length === 1) {
                    // Root level file
                    folderId = rootFolderId;
                  } else {
                    // Nested file - get from map
                    folderId = getFolderIdFromPath(
                      fileItem.folderPath,
                      folderIdMapRef.current,
                      rootFolderId
                    );
                  }

                  // Get existing document names
                  const existingNames = await getExistingNames(folderId);

                  // Generate unique document name
                  const nameWithoutExt = fileItem.name.replace(/\.[^/.]+$/, "");
                  const uniqueName = generateUniqueName(
                    nameWithoutExt,
                    existingNames.documents
                  );

                  // Upload file to storage
                  const uploadResult = await uploadFileMutation.mutateAsync(
                    fileItem.file
                  );

                  // Create document
                  const document = await createDocumentMutation.mutateAsync({
                    name: uniqueName,
                    description: undefined,
                    folderId,
                    departmentIds,
                    storageFileId: uploadResult.id,
                  });

                  fileItem.status = "success";
                  fileItem.documentId = document.id;
                  fileItem.progress = 100;

                  completedCount++;
                } catch (error) {
                  fileItem.status = "error";
                  const err = error as {
                    response?: { data?: { message?: string } };
                    message?: string;
                  };
                  const errorMessage =
                    err.response?.data?.message ||
                    err.message ||
                    "Erro ao fazer upload";
                  fileItem.error = errorMessage;

                  errorsRef.current.push({
                    item: `Arquivo: ${fileItem.name}`,
                    error: errorMessage,
                  });

                  failedCount++;
                }

                const newProgress = {
                  ...state.progress,
                  completedFiles: completedCount,
                  failedFiles: failedCount,
                };

                setState((prev) => ({
                  ...prev,
                  files: [...updatedFiles],
                  progress: newProgress,
                }));

                onProgress?.(newProgress);
              })();

              inProgress.add(uploadTask);

              uploadTask.finally(() => {
                inProgress.delete(uploadTask);
              });
            }

            // Wait for at least one to complete
            if (inProgress.size > 0) {
              await Promise.race(inProgress);
            }
          }

          return updatedFiles;
        };

        const uploadedFiles = await tempUploadFiles(updatedFiles);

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
          toast.success("Upload concluído com sucesso!");
        } else if (result.uploadedFiles > 0) {
          toast.warning(`Upload concluído com ${result.failedFiles} falha(s)`);
        } else {
          toast.error("Falha no upload");
        }

        return result;
      } catch (error) {
        const err = error as { message?: string };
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
            { item: "Geral", error: err.message || "Erro desconhecido" },
          ],
        };

        setState((prev) => ({
          ...prev,
          isUploading: false,
          isCancelled: cancelledRef.current,
          result: errorResult,
        }));

        onComplete?.(errorResult);
        toast.error("Erro durante o upload");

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
      state.progress,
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
    toast.info("Upload cancelado");
  }, []);

  return {
    ...state,
    startUpload,
    cancel,
  };
}
