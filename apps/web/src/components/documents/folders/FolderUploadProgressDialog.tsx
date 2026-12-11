"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Folder,
  FileText,
  CheckCircle2,
  XCircle,
  Loader2,
  ChevronDown,
  ChevronRight,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  FolderItem,
  FileItem,
  UploadProgress,
  UploadResult,
} from "@/types/document";
import { formatBytes } from "@/lib/baseUtils";
import { renderReportText } from "@/utils/folder-upload-helpers";

interface FolderUploadProgressDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  folders: FolderItem[];
  files: FileItem[];
  progress: UploadProgress;
  isUploading: boolean;
  result?: UploadResult;
  onCancel?: () => void;
}

export function FolderUploadProgressDialog({
  open,
  onOpenChange,
  folders,
  files,
  progress,
  isUploading,
  result,
  onCancel,
}: FolderUploadProgressDialogProps) {
  const t = useTranslations();
  const locale = useLocale();
  const [foldersExpanded, setFoldersExpanded] = useState(true);
  const [filesExpanded, setFilesExpanded] = useState(true);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "success":
        return <CheckCircle2 className="h-4 w-4 text-de-success" />;
      case "error":
        return <XCircle className="h-4 w-4 text-de-danger" />;
      case "uploading":
        return <Loader2 className="h-4 w-4 text-de-brand-ink animate-spin" />;
      default:
        return <div className="h-4 w-4 rounded-full border-2 border-muted" />;
    }
  };

  const totalProgress =
    progress.totalFolders + progress.totalFiles > 0
      ? ((progress.completedFolders + progress.completedFiles) /
          (progress.totalFolders + progress.totalFiles)) *
        100
      : 0;

  const canClose = !isUploading || !!result;

  const handleClose = () => {
    if (canClose) {
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>
            {isUploading
              ? t("documents.folders.progress.titleUploading")
              : result
                ? t("documents.folders.progress.titleDone")
                : t("documents.folders.progress.titlePreparing")}
          </DialogTitle>
          <DialogDescription>
            {isUploading
              ? t("documents.folders.progress.descUploading")
              : result
                ? t("documents.folders.progress.descDone", {
                    uploaded: result.uploadedFiles,
                    total: result.totalFiles,
                  })
                : t("documents.folders.progress.descPreparing")}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
          {/* Progress Bar */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">
                {t("documents.folders.progress.overall")}
              </span>
              <span className="font-medium">{Math.round(totalProgress)}%</span>
            </div>
            <Progress value={totalProgress} className="h-2" />
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>
                {t("documents.folders.progress.foldersProgress", {
                  done: progress.completedFolders,
                  total: progress.totalFolders,
                })}
              </span>
              <span>
                {t("documents.folders.progress.filesProgress", {
                  done: progress.completedFiles,
                  total: progress.totalFiles,
                })}
              </span>
            </div>
          </div>

          {/* Current File */}
          {isUploading && progress.currentFile && (
            <div className="flex items-center gap-2 text-sm p-2 rounded-md bg-muted">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="truncate">{progress.currentFile}</span>
            </div>
          )}

          {/* Folders List */}
          {folders.length > 0 && (
            <Collapsible
              open={foldersExpanded}
              onOpenChange={setFoldersExpanded}
            >
              <CollapsibleTrigger className="flex items-center gap-2 w-full hover:bg-muted/50 p-2 rounded-md">
                {foldersExpanded ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
                <Folder className="h-4 w-4" />
                <span className="font-medium">
                  {t("documents.folders.progress.foldersSection", {
                    done: progress.completedFolders,
                    total: folders.length,
                  })}
                </span>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <ScrollArea className="h-[150px] mt-2">
                  <div className="space-y-1">
                    {folders.map((folder, index) => (
                      <div
                        key={index}
                        className={cn(
                          "flex items-center gap-2 p-2 rounded-md text-sm",
                          folder.status === "success" &&
                            "bg-de-success-soft dark:bg-green-950/20",
                          folder.status === "error" &&
                            "bg-de-danger-soft dark:bg-red-950/20"
                        )}
                      >
                        {getStatusIcon(folder.status)}
                        <span className="flex-1 truncate" title={folder.path}>
                          {folder.name}
                        </span>
                        {folder.error && (
                          <AlertCircle className="h-4 w-4 text-de-danger" />
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CollapsibleContent>
            </Collapsible>
          )}

          {/* Files List */}
          <Collapsible open={filesExpanded} onOpenChange={setFilesExpanded}>
            <CollapsibleTrigger className="flex items-center gap-2 w-full hover:bg-muted/50 p-2 rounded-md">
              {filesExpanded ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
              <FileText className="h-4 w-4" />
              <span className="font-medium">
                {t("documents.folders.progress.filesSection", {
                  done: progress.completedFiles,
                  total: files.length,
                })}
              </span>
              {progress.failedFiles > 0 && (
                <span className="text-de-danger text-xs">
                  {t("documents.folders.progress.failuresInline", {
                    count: progress.failedFiles,
                  })}
                </span>
              )}
            </CollapsibleTrigger>
            <CollapsibleContent>
              <ScrollArea className="h-[200px] mt-2">
                <div className="space-y-1">
                  {files.map((file, index) => (
                    <div
                      key={index}
                      className={cn(
                        "flex items-center gap-2 p-2 rounded-md text-sm",
                        file.status === "success" &&
                          "bg-de-success-soft dark:bg-green-950/20",
                        file.status === "error" &&
                          "bg-de-danger-soft dark:bg-red-950/20",
                        file.status === "uploading" &&
                          "bg-de-brand-soft dark:bg-blue-950/20"
                      )}
                    >
                      {getStatusIcon(file.status)}
                      <div className="flex-1 min-w-0">
                        <div className="truncate" title={file.path}>
                          {file.name}
                        </div>
                        {file.error && (
                          <div className="text-xs text-de-danger dark:text-red-400 truncate">
                            {renderReportText(t, file.error)}
                          </div>
                        )}
                        <div className="text-xs text-muted-foreground">
                          {formatBytes(file.file.size, locale)}
                        </div>
                      </div>
                      {file.progress !== undefined &&
                        file.status === "uploading" && (
                          <span className="text-xs text-muted-foreground">
                            {file.progress}%
                          </span>
                        )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CollapsibleContent>
          </Collapsible>

          {/* Result Summary */}
          {result && (
            <div className="p-4 rounded-md bg-muted space-y-2">
              <h4 className="font-medium">
                {t("documents.folders.progress.summary")}
              </h4>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-muted-foreground">
                    {t("documents.folders.progress.foldersCreated")}
                  </span>
                  <span className="ml-2 font-medium">
                    {result.createdFolders}/{result.totalFolders}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    {t("documents.folders.progress.filesSent")}
                  </span>
                  <span className="ml-2 font-medium">
                    {result.uploadedFiles}/{result.totalFiles}
                  </span>
                </div>
                {result.failedFiles > 0 && (
                  <div className="col-span-2">
                    <span className="text-de-danger dark:text-red-400">
                      {t("documents.folders.progress.failures", {
                        count: result.failedFiles,
                      })}
                    </span>
                  </div>
                )}
              </div>
              {result.errors.length > 0 && (
                <div className="mt-2">
                  <details className="text-xs">
                    <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                      {t("documents.folders.progress.viewErrors", {
                        count: result.errors.length,
                      })}
                    </summary>
                    <div className="mt-2 space-y-1 max-h-[100px] overflow-y-auto">
                      {result.errors.map((err, idx) => (
                        <div
                          key={idx}
                          className="text-de-danger dark:text-red-400"
                        >
                          <span className="font-medium">
                            {renderReportText(t, err.item)}:
                          </span>{" "}
                          {renderReportText(t, err.error)}
                        </div>
                      ))}
                    </div>
                  </details>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          {isUploading && !result ? (
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={!onCancel}
            >
              {t("documents.dialogs.cancel")}
            </Button>
          ) : (
            <Button type="button" onClick={handleClose}>
              {t("documents.folders.progress.close")}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
