"use client";

import { useCallback, useState, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import type { MessageKey } from "@doc-era/i18n";
import {
  Upload,
  FolderOpen,
  X,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  FileX,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  parseFileList,
  getFolderStructureSummary,
  filterValidFiles,
  renderReportText,
} from "@/utils/folder-upload-helpers";
import { formatBytes } from "@/lib/baseUtils";
import { FolderItem, FileItem } from "@/types/document";

type DropzoneError = {
  key: MessageKey;
  params: Record<string, string | number>;
};

interface FolderUploadDropzoneProps {
  onFolderSelect: (
    data: {
      folders: FolderItem[];
      files: FileItem[];
      rootFolderName: string;
    } | null
  ) => void;
  disabled?: boolean;
}

const MAX_TOTAL_SIZE = 500 * 1024 * 1024; // 500MB
const MAX_FILES = 1000;

export function FolderUploadDropzone({
  onFolderSelect,
  disabled,
}: FolderUploadDropzoneProps) {
  const t = useTranslations();
  const locale = useLocale();
  const [isDragActive, setIsDragActive] = useState(false);
  const [selectedData, setSelectedData] = useState<{
    folders: FolderItem[];
    files: FileItem[];
    rootFolderName: string;
  } | null>(null);
  const [error, setError] = useState<DropzoneError | null>(null);
  const [invalidFiles, setInvalidFiles] = useState<FileItem[]>([]);
  const [invalidFilesExpanded, setInvalidFilesExpanded] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const processFiles = useCallback(
    (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) {
        return;
      }

      setError(null);

      // Get root folder name from first file
      const firstFile = fileList[0] as File & { webkitRelativePath?: string };
      const relativePath = firstFile.webkitRelativePath || firstFile.name;
      const rootFolderName = relativePath.split("/")[0];

      // Validate number of files
      if (fileList.length > MAX_FILES) {
        setError({
          key: "documents.folders.dropzone.tooManyFiles",
          params: { max: MAX_FILES, selected: fileList.length },
        });
        return;
      }

      // Parse structure
      const { folders, files } = parseFileList(fileList, rootFolderName);

      // Filter valid files
      const { valid: validFiles, invalid: invalidFiles } =
        filterValidFiles(files);

      if (invalidFiles.length > 0) {
        setInvalidFiles(invalidFiles);
        setError({
          key: "documents.folders.dropzone.unsupportedIgnored",
          params: { count: invalidFiles.length },
        });
      } else {
        setInvalidFiles([]);
      }

      // Calculate total size
      const summary = getFolderStructureSummary(folders, validFiles);

      if (summary.totalSize > MAX_TOTAL_SIZE) {
        setError({
          key: "documents.folders.dropzone.tooLarge",
          params: {
            limit: formatBytes(MAX_TOTAL_SIZE, locale),
            total: formatBytes(summary.totalSize, locale),
          },
        });
        return;
      }

      const data = {
        folders,
        files: validFiles,
        rootFolderName,
      };

      setSelectedData(data);
      onFolderSelect(data);
    },
    [onFolderSelect, locale]
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
  }, []);

  const readDirectory = useCallback(
    async (
      dirEntry: FileSystemDirectoryEntry,
      fileList: File[],
      path: string = ""
    ): Promise<void> => {
      const dirReader = dirEntry.createReader();

      return new Promise((resolve) => {
        const readEntries = () => {
          dirReader.readEntries(async (entries) => {
            if (entries.length === 0) {
              resolve();
              return;
            }

            for (const entry of entries) {
              if (entry.isFile) {
                const file = await new Promise<File>((res) => {
                  (entry as FileSystemFileEntry).file((f) => {
                    // Add webkitRelativePath manually
                    const newPath = path ? `${path}/${f.name}` : f.name;
                    Object.defineProperty(f, "webkitRelativePath", {
                      value: newPath,
                      writable: false,
                    });
                    res(f);
                  });
                });
                fileList.push(file);
              } else if (entry.isDirectory) {
                const newPath = path ? `${path}/${entry.name}` : entry.name;
                await readDirectory(
                  entry as FileSystemDirectoryEntry,
                  fileList,
                  newPath
                );
              }
            }

            readEntries(); // Continue reading
          });
        };

        readEntries();
      });
    },
    []
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragActive(false);

      if (disabled) return;

      const items = Array.from(e.dataTransfer.items);
      const fileList: File[] = [];

      // Process DataTransferItemList to get files with paths
      const processEntries = async () => {
        for (const item of items) {
          if (item.kind === "file") {
            const entry = item.webkitGetAsEntry();
            if (entry?.isDirectory) {
              await readDirectory(entry as FileSystemDirectoryEntry, fileList);
            }
          }
        }

        // Create FileList-like object
        const dt = new DataTransfer();
        fileList.forEach((file) => dt.items.add(file));
        processFiles(dt.files);
      };

      processEntries();
    },
    [disabled, processFiles, readDirectory]
  );

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      processFiles(files);
    },
    [processFiles]
  );

  const handleRemove = useCallback(() => {
    setSelectedData(null);
    setError(null);
    setInvalidFiles([]);
    setInvalidFilesExpanded(false);
    onFolderSelect(null);
    if (inputRef.current) {
      inputRef.current.value = "";
    }
  }, [onFolderSelect]);

  const handleClick = useCallback(() => {
    if (!disabled) {
      inputRef.current?.click();
    }
  }, [disabled]);

  if (selectedData) {
    const summary = getFolderStructureSummary(
      selectedData.folders,
      selectedData.files
    );

    return (
      <div className="space-y-3">
        <div className="border rounded-lg p-4 bg-muted/50">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-md bg-de-brand-soft dark:bg-blue-900/20">
              <FolderOpen className="h-6 w-6 text-de-brand-ink dark:text-blue-400" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-medium truncate">
                  {selectedData.rootFolderName}
                </h4>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleRemove}
                  disabled={disabled}
                  className="h-8 w-8 p-0"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                <p>
                  {t("documents.folders.dropzone.foldersCount", {
                    count: summary.totalFolders,
                  })}
                </p>
                <p>
                  {t("documents.folders.dropzone.filesCount", {
                    count: summary.totalFiles,
                  })}
                </p>
                <p>{formatBytes(summary.totalSize, locale)}</p>
                {summary.maxDepth > 1 && (
                  <p>
                    {t("documents.folders.dropzone.maxDepth", {
                      depth: summary.maxDepth,
                    })}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{t(error.key, error.params)}</AlertDescription>
          </Alert>
        )}

        {invalidFiles.length > 0 && (
          <Collapsible
            open={invalidFilesExpanded}
            onOpenChange={setInvalidFilesExpanded}
          >
            <CollapsibleTrigger className="flex items-center gap-2 w-full p-2 rounded-md hover:bg-muted/50 transition-colors">
              {invalidFilesExpanded ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
              <FileX className="h-4 w-4 text-de-warning" />
              <span className="text-sm font-medium">
                {t("documents.folders.dropzone.unsupportedTitle", {
                  count: invalidFiles.length,
                })}
              </span>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="mt-2 space-y-1 max-h-[200px] overflow-y-auto border rounded-md p-2">
                {invalidFiles.map((file, index) => (
                  <div
                    key={index}
                    className="flex items-start gap-2 p-2 rounded-md bg-de-warning-soft dark:bg-orange-950/20 text-sm"
                  >
                    <FileX className="h-4 w-4 text-de-warning mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="truncate font-medium" title={file.path}>
                        {file.name}
                      </div>
                      {file.error && (
                        <div className="text-xs text-de-warning dark:text-orange-400 mt-0.5">
                          {renderReportText(t, file.error)}
                        </div>
                      )}
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {formatBytes(file.file.size, locale)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CollapsibleContent>
          </Collapsible>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div
        onClick={handleClick}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "border-2 border-dashed rounded-lg p-8 transition-colors cursor-pointer",
          isDragActive
            ? "border-primary bg-primary/5"
            : "border-muted-foreground/25 hover:border-muted-foreground/50",
          disabled && "opacity-50 cursor-not-allowed"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          /* @ts-expect-error - webkitdirectory is not in standard types */
          webkitdirectory=""
          directory=""
          multiple
          onChange={handleInputChange}
          disabled={disabled}
          className="hidden"
        />

        <div className="flex flex-col items-center justify-center text-center space-y-3">
          <div className="p-3 rounded-full bg-muted">
            <Upload className="h-6 w-6 text-muted-foreground" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-medium">
              {isDragActive
                ? t("documents.folders.dropzone.dragActive")
                : t("documents.folders.dropzone.click")}
            </p>
            <p className="text-xs text-muted-foreground">
              {t("documents.folders.dropzone.orDrop")}
            </p>
          </div>
          <div className="text-xs text-muted-foreground space-y-1">
            <p>{t("documents.folders.dropzone.limitFiles", { max: MAX_FILES })}</p>
            <p>
              {t("documents.folders.dropzone.maxSize", {
                size: formatBytes(MAX_TOTAL_SIZE, locale),
              })}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{t(error.key, error.params)}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
