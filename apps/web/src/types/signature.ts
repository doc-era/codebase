import type { Locale } from "@doc-era/i18n";

export enum SignatureRequestStatus {
  PENDING = 'pending',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
  EXPIRED = 'expired',
}

export enum SignatureFlowType {
  SEQUENTIAL = 'sequential',
  PARALLEL = 'parallel',
}

export enum SignerStatus {
  PENDING = 'pending',
  SIGNED = 'signed',
  DECLINED = 'declined',
}

export enum SignatureAuthMethod {
  EMAIL_PASSWORD = 'email_password',
  CERTIFICATE = 'certificate',
  EXTERNAL_EMAIL_CODE = 'external_email_code',
  PORTAL_SESSION = 'portal_session',
}

export interface SignatureRequestSigner {
  id: string;
  userId: string | null;
  email: string;
  name: string;
  isExternal: boolean;
  order: number;
  status: SignerStatus;
  signedAt: string | null;
  declinedAt: string | null;
  declineReason: string | null;
  signature: {
    id: string;
    authenticationMethod: SignatureAuthMethod;
    createdAt: string;
  } | null;
}

export interface SignatureRequest {
  id: string;
  organizationId: string;
  documentId: string;
  documentVersionId: string;
  document: {
    id: string;
    name: string;
    description: string | null;
  };
  version: {
    id: string;
    versionNumber: number;
    storageFile: {
      id: string;
      originalName: string;
      mimeType: string;
      size: number;
    };
  };
  requestedBy: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  };
  status: SignatureRequestStatus;
  flowType: SignatureFlowType;
  message: string | null;
  expiresAt: string | null;
  completedAt: string | null;
  signers: SignatureRequestSigner[];
  createdAt: string;
  updatedAt: string;
}

export interface SignatureRequestListItem {
  id: string;
  documentId: string;
  documentVersionId: string;
  document: {
    id: string;
    name: string;
  };
  version: {
    id: string;
    versionNumber: number;
  };
  requestedBy: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  };
  status: SignatureRequestStatus;
  flowType: SignatureFlowType;
  message: string | null;
  signers: SignatureRequestSigner[];
  signersCount: number;
  signedCount: number;
  pendingCount: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface SignaturePosition {
  pageNumber: number;
  x: number;
  y: number;
  width?: number;
  height?: number;
}

export interface CreateSignatureRequestDto {
  documentVersionId: string;
  flowType: SignatureFlowType;
  signers: {
    userId?: string;
    customerId?: string;
    email: string;
    name: string;
    isExternal: boolean;
    order: number;
    /** Omitted = customer's / organization default language. */
    language?: Locale;
    signaturePosition?: SignaturePosition;
  }[];
  message?: string;
  pdfPassword?: string;
  expiresAt?: string;
}

export interface SignDocumentDto {
  email: string;
  password: string;
  authenticationMethod?: 'email_password' | 'certificate';
  certificateId?: string;
}

export interface DeclineSignatureDto {
  reason: string;
}

export interface CancelSignatureRequestDto {
  reason: string;
}

export interface SignedDocumentVersion {
  id: string;
  signatureRequestId: string;
  documentId: string;
  originalVersionId: string;
  storageFileId: string;
  documentHash: string;
  hashAlgorithm: string;
  signaturesCount: number;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

// Batch Signature Types
export interface BatchDocument {
  documentId: string;
  documentVersionId: string;
  documentName: string;
  versionNumber: number;
  isPasswordProtected: boolean;
  pdfPassword?: string;
}

export interface CreateSignatureBatchDto {
  documents: {
    documentId: string;
    documentVersionId: string;
    pdfPassword?: string;
  }[];
  flowType: SignatureFlowType;
  signers: {
    userId?: string;
    customerId?: string;
    email: string;
    name: string;
    isExternal: boolean;
    order: number;
    language?: Locale;
  }[];
  message?: string;
  expiresAt?: string;
}

export interface SignatureBatch {
  id: string;
  organizationId: string;
  createdByUserId: string;
  createdBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  totalDocuments: number;
  status: string;
  createdAt: string;
  statistics: {
    pending: number;
    inProgress: number;
    completed: number;
    cancelled: number;
    expired: number;
  };
}

export interface SignatureBatchDetail extends SignatureBatch {
  /** Requests in the batch for documents the viewer may not see (not listed). */
  hiddenCount?: number;
  signatureRequests: {
    id: string;
    documentId: string;
    documentName: string;
    documentVersionId: string;
    versionNumber: number;
    status: SignatureRequestStatus;
    signersCount: number;
    signedCount: number;
    createdAt: string;
  }[];
}

