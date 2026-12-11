import type { MessageKey } from "@doc-era/i18n";
import type { ContentCreator } from "@/lib/content-creator";

export interface DateNotification {
  id: string;
  documentDateId: string;
  notificationValue: number;
  notificationUnit: "hours" | "days" | "months";
  createdAt: string;
}

export interface DocumentDate {
  id: string;
  label: string;
  date: string;
  resolved: boolean;
  resolvedAt?: string;
  resolvedBy?: {
    id: string;
    firstName: string;
    lastName: string;
  };
  resolutionNotes?: string;
  createdBy: {
    id: string;
    firstName: string;
    lastName: string;
  };
  createdAt: string;
  notifications?: DateNotification[];
}

export interface DocumentFolder {
  id: string;
  organizationId: string;
  parentFolderId: string | null;
  name: string;
  description: string | null;
  /** Null when a client created it through the portal. */
  createdByUserId: string | null;
  departments: Array<{
    id: string;
    name: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface Document {
  id: string;
  organizationId: string;
  folderId: string | null;
  name: string;
  description: string | null;
  /** Null when a client created it through the portal. */
  createdByUserId: string | null;
  departments: Array<{
    id: string;
    name: string;
  }>;
  versionId?: string;
  dates?: DocumentDate[];
  createdAt: string;
  updatedAt: string;
}

export interface DocumentVersion {
  id: string;
  versionNumber: number;
  uploadNotes: string | null;
  isPasswordProtected?: boolean;
  createdAt: string;
  signaturesCount: number;
  /** Member or client (portal) who uploaded it. */
  uploadedBy: ContentCreator | null;
  storageFile: {
    id: string;
    originalName: string;
    mimeType: string;
    size: number;
  };
}

export interface ExistingSignature {
  id: string;
  signerName: string | null;
  signerOrganization: string | null;
  signingTime: string | null;
  certificateIssuer: string | null;
  certificateSerialNumber: string | null;
  certificateValidFrom: string | null;
  certificateValidTo: string | null;
  signatureReason: string | null;
  signatureLocation: string | null;
  signatureContactInfo: string | null;
  signatureFieldName: string | null;
  metadata: Record<string, unknown> | null;
  extractionError: string | null;
  createdAt: string;
}

export interface CreateFolderData {
  name: string;
  description?: string;
  parentFolderId?: string;
  departmentIds?: string[];
}

export interface UpdateFolderData {
  name?: string;
  description?: string;
  departmentIds?: string[];
}

export interface CreateDocumentData {
  name: string;
  description?: string;
  folderId?: string;
  departmentIds?: string[];
  documentTypeIds?: string[];
  storageFileId?: string;
  dates?: Array<{ label: string; date: string }>;
}

export interface UpdateDocumentData {
  name?: string;
  description?: string;
  departmentIds?: string[];
}

export interface MoveDocumentData {
  folderId?: string | null;
}

export interface UploadVersionData {
  uploadNotes?: string;
}

export interface TreeNode {
  id: string;
  name: string;
  description: string | null;
  type: "folder" | "document";
  departments: Array<{
    id: string;
    name: string;
  }>;
  children?: TreeNode[];
  latestVersion?: {
    id: string;
    versionNumber: number;
    storageFile: {
      id: string;
      originalName: string;
      mimeType: string;
      size: number;
    };
    createdAt: string;
  };
  dates?: DocumentDate[];
  /** Member or client (portal) who created it. */
  createdBy: ContentCreator | null;
  createdAt: string;
  updatedAt: string;
}

export interface SearchDocumentResult {
  id: string;
  name: string;
  description: string | null;
  folderId: string | null;
  folder: {
    id: string;
    name: string;
  } | null;
  departments: Array<{
    id: string;
    name: string;
  }>;
  latestVersion: {
    id: string;
    versionNumber: number;
    originalFilename: string;
    mimeType: string;
    size: number;
    createdAt: string;
    ocrStatus?: string;
    ocrConfidence?: number;
  } | null;
  snippet?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SearchDocumentsResponse {
  documents: SearchDocumentResult[];
  searchedContent: boolean;
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasMore: boolean;
  };
}

export interface SearchDocumentsParams {
  query: string;
  folderId?: string;
  departmentIds?: string[];
  page?: number;
  limit?: number;
}

export interface DocumentType {
  id: string;
  organizationId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentDocumentType {
  id: string;
  documentId: string;
  documentTypeId: string;
  assignedAt: string;
  assignedByMember: {
    id: string;
    name: string;
  };
  documentType: DocumentType;
}

export interface CreateDocumentTypeDto {
  name: string;
}

export interface UpdateDocumentTypeDto {
  name?: string;
}

export interface AssignDocumentTypesDto {
  documentTypeIds: string[];
}

// Folder Upload Types
export type UploadStatus = 'pending' | 'uploading' | 'success' | 'error';

/**
 * A piece of the upload report kept as data, so it is rendered in the language
 * active at display time: a catalog key with its values, or text that came from
 * the server (already in the request language).
 */
export type ReportText =
  | { key: MessageKey; params?: Record<string, string | number> }
  | { text: string };

export interface FolderItem {
  path: string;
  name: string;
  status: UploadStatus;
  parentPath: string | null;
  folderId?: string;
  error?: ReportText;
}

export interface FileItem {
  path: string;
  name: string;
  file: File;
  status: UploadStatus;
  folderPath: string;
  progress?: number;
  error?: ReportText;
  documentId?: string;
}

export interface UploadProgress {
  totalFolders: number;
  completedFolders: number;
  totalFiles: number;
  completedFiles: number;
  failedFiles: number;
  currentFile?: string;
}

export interface UploadResult {
  success: boolean;
  totalFolders: number;
  createdFolders: number;
  totalFiles: number;
  uploadedFiles: number;
  failedFiles: number;
  errors: Array<{
    item: ReportText;
    error: ReportText;
  }>;
}

export interface FolderUploadState {
  folders: FolderItem[];
  files: FileItem[];
  isUploading: boolean;
  isPaused: boolean;
  progress: UploadProgress;
}
