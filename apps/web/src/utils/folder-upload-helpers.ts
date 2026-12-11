import type { MessageKey } from "@doc-era/i18n";
import type { Translate } from "@/i18n/translate";
import { FolderItem, FileItem, ReportText } from "@/types/document";

/**
 * Parse FileList to extract folder structure and files
 */
export function parseFileList(
  fileList: FileList,
  _rootFolderName: string
): {
  folders: FolderItem[];
  files: FileItem[];
} {
  const folderMap = new Map<string, FolderItem>();
  const fileItems: FileItem[] = [];

  // Process each file
  Array.from(fileList).forEach((file) => {
    const relativePath =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
      file.name;
    const pathParts = relativePath.split("/");

    // Remove root folder name (first part)
    const rootName = pathParts[0];

    // Process intermediate folders
    let currentPath = rootName;
    for (let i = 1; i < pathParts.length - 1; i++) {
      const folderName = pathParts[i];
      const parentPath = i === 1 ? null : pathParts.slice(0, i).join("/");
      currentPath = pathParts.slice(0, i + 1).join("/");

      if (!folderMap.has(currentPath)) {
        folderMap.set(currentPath, {
          path: currentPath,
          name: folderName,
          status: "pending",
          parentPath,
          error: undefined,
        });
      }
    }

    // Add file
    const fileName = pathParts[pathParts.length - 1];
    const folderPath =
      pathParts.length > 2 ? pathParts.slice(0, -1).join("/") : rootName;

    fileItems.push({
      path: relativePath,
      name: fileName,
      file,
      status: "pending",
      folderPath,
      progress: 0,
      error: undefined,
    });
  });

  // Convert map to array and sort by depth
  const folders = Array.from(folderMap.values());
  const sortedFolders = sortFoldersByDepth(folders);

  return {
    folders: sortedFolders,
    files: fileItems,
  };
}

/**
 * Sort folders by depth (parents first)
 */
export function sortFoldersByDepth(folders: FolderItem[]): FolderItem[] {
  return folders.sort((a, b) => {
    const depthA = a.path.split("/").length;
    const depthB = b.path.split("/").length;
    return depthA - depthB;
  });
}

/**
 * Generate unique name by adding suffix if conflict exists
 */
export function generateUniqueName(
  baseName: string,
  existingNames: string[]
): string {
  if (!existingNames.includes(baseName)) {
    return baseName;
  }

  // Extract name and extension
  const lastDotIndex = baseName.lastIndexOf(".");
  const nameWithoutExt =
    lastDotIndex > 0 ? baseName.substring(0, lastDotIndex) : baseName;
  const extension = lastDotIndex > 0 ? baseName.substring(lastDotIndex) : "";

  // Find next available number
  let counter = 1;
  let newName = `${nameWithoutExt} (${counter})${extension}`;

  while (existingNames.includes(newName)) {
    counter++;
    newName = `${nameWithoutExt} (${counter})${extension}`;
  }

  return newName;
}

/**
 * Get folder ID from path using folder ID map
 */
export function getFolderIdFromPath(
  folderPath: string,
  folderIdMap: Map<string, string>,
  rootFolderId?: string
): string | undefined {
  // If it's root level, return root folder ID
  const pathParts = folderPath.split("/");
  if (pathParts.length === 1) {
    return rootFolderId;
  }

  // Otherwise get from map
  return folderIdMap.get(folderPath) || rootFolderId;
}

/**
 * Calculate total size of files
 */
export function calculateTotalSize(files: FileItem[]): number {
  return files.reduce((total, fileItem) => total + fileItem.file.size, 0);
}

/**
 * Format bytes to human readable string
 */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 Bytes";

  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
}

/**
 * Get parent folder path
 */
export function getParentFolderPath(path: string): string | null {
  const pathParts = path.split("/");
  if (pathParts.length <= 1) {
    return null;
  }
  return pathParts.slice(0, -1).join("/");
}

/**
 * Validate file type
 */
export function isValidFileType(file: File): boolean {
  const validTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "text/plain",
    "image/jpeg",
    "image/png",
  ];

  return validTypes.includes(file.type);
}

/**
 * Filter invalid files
 */
export function filterValidFiles(files: FileItem[]): {
  valid: FileItem[];
  invalid: FileItem[];
} {
  const valid: FileItem[] = [];
  const invalid: FileItem[] = [];

  files.forEach((fileItem) => {
    if (isValidFileType(fileItem.file)) {
      valid.push(fileItem);
    } else {
      invalid.push({
        ...fileItem,
        status: "error",
        error: {
          key: "documents.upload.report.unsupportedType",
          params: { type: fileItem.file.type },
        },
      });
    }
  });

  return { valid, invalid };
}

/**
 * Get folder structure summary
 */
export function getFolderStructureSummary(
  folders: FolderItem[],
  files: FileItem[]
): {
  totalFolders: number;
  totalFiles: number;
  totalSize: number;
  maxDepth: number;
} {
  const maxDepth = folders.reduce((max, folder) => {
    const depth = folder.path.split("/").length;
    return Math.max(max, depth);
  }, 0);

  return {
    totalFolders: folders.length,
    totalFiles: files.length,
    totalSize: calculateTotalSize(files),
    maxDepth,
  };
}

/** An error that already knows which catalog message describes it. */
export class UploadReportError extends Error {
  constructor(readonly reportKey: MessageKey) {
    super(reportKey);
  }
}

/**
 * Extract the report text from an API (axios) error: the server's message (it
 * answers in the request language), else the error's own message, else the
 * catalog fallback.
 */
export function getUploadErrorMessage(
  error: unknown,
  fallback: MessageKey
): ReportText {
  if (error instanceof UploadReportError) return { key: error.reportKey };
  const err = error as {
    response?: { data?: { message?: string } };
    message?: string;
  };
  const text = err.response?.data?.message || err.message;
  return text ? { text } : { key: fallback };
}

/** Render a report text in the active language. */
export function renderReportText(t: Translate, report: ReportText): string {
  return "text" in report ? report.text : t(report.key, report.params);
}

/**
 * Run `worker` for indexes 0..count-1 with at most `limit` tasks in flight.
 * Stops scheduling new work (and stops waiting) once `isCancelled` returns true.
 * `worker` is expected to handle its own errors.
 */
export async function runWithConcurrency(
  count: number,
  limit: number,
  isCancelled: () => boolean,
  worker: (index: number) => Promise<void>
): Promise<void> {
  const queue = Array.from({ length: count }, (_, index) => index);
  const inProgress = new Set<Promise<void>>();

  while (queue.length > 0 || inProgress.size > 0) {
    if (isCancelled()) break;

    while (inProgress.size < limit && queue.length > 0) {
      const task = worker(queue.shift()!);
      inProgress.add(task);
      task.finally(() => {
        inProgress.delete(task);
      });
    }

    if (inProgress.size > 0) {
      await Promise.race(inProgress);
    }
  }
}
