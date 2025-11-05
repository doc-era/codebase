"use client";

import {
  FileText,
  FileImage,
  FileSpreadsheet,
  FileVideo,
  FileAudio,
  FileArchive,
  FileCode,
  File,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface FileIconProps {
  mimeType?: string;
  fileName?: string;
  className?: string;
}

export function FileIcon({ mimeType, fileName, className }: FileIconProps) {
  // Helper function to get file extension from filename
  const getFileExtension = (name?: string): string => {
    if (!name) return "";
    const parts = name.split(".");
    return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : "";
  };

  const extension = getFileExtension(fileName);
  const mime = mimeType?.toLowerCase() || "";

  // PDF files
  if (mime === "application/pdf" || extension === "pdf") {
    return <FileText className={cn("h-4 w-4 text-red-500", className)} />;
  }

  // Word documents
  if (
    mime === "application/msword" ||
    mime ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    ["doc", "docx"].includes(extension)
  ) {
    return <FileText className={cn("h-4 w-4 text-blue-500", className)} />;
  }

  // Excel spreadsheets
  if (
    mime === "application/vnd.ms-excel" ||
    mime ===
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
    ["xls", "xlsx", "csv"].includes(extension)
  ) {
    return (
      <FileSpreadsheet className={cn("h-4 w-4 text-green-600", className)} />
    );
  }

  // PowerPoint presentations
  if (
    mime === "application/vnd.ms-powerpoint" ||
    mime ===
      "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
    ["ppt", "pptx"].includes(extension)
  ) {
    return (
      <FileSpreadsheet className={cn("h-4 w-4 text-orange-500", className)} />
    );
  }

  // Images
  if (
    mime.startsWith("image/") ||
    ["jpg", "jpeg", "png", "gif", "bmp", "svg", "webp"].includes(extension)
  ) {
    return <FileImage className={cn("h-4 w-4 text-purple-500", className)} />;
  }

  // Videos
  if (
    mime.startsWith("video/") ||
    ["mp4", "avi", "mov", "mkv", "webm"].includes(extension)
  ) {
    return <FileVideo className={cn("h-4 w-4 text-pink-500", className)} />;
  }

  // Audio
  if (
    mime.startsWith("audio/") ||
    ["mp3", "wav", "ogg", "m4a", "flac"].includes(extension)
  ) {
    return <FileAudio className={cn("h-4 w-4 text-indigo-500", className)} />;
  }

  // Archives
  if (
    [
      "application/zip",
      "application/x-rar",
      "application/x-rar-compressed",
      "application/x-7z-compressed",
      "application/x-tar",
      "application/gzip",
    ].includes(mime) ||
    ["zip", "rar", "7z", "tar", "gz"].includes(extension)
  ) {
    return <FileArchive className={cn("h-4 w-4 text-yellow-600", className)} />;
  }

  // Code files
  if (
    mime.startsWith("text/") ||
    [
      "js",
      "jsx",
      "ts",
      "tsx",
      "html",
      "css",
      "json",
      "xml",
      "py",
      "java",
      "c",
      "cpp",
      "php",
      "rb",
      "go",
    ].includes(extension)
  ) {
    return <FileCode className={cn("h-4 w-4 text-cyan-500", className)} />;
  }

  // Default fallback
  return <File className={cn("h-4 w-4 text-gray-500", className)} />;
}

