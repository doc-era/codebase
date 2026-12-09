/**
 * OCSP Response Status
 * Represents the status returned by an OCSP responder
 */
export enum OcspStatus {
  GOOD = 'good',
  REVOKED = 'revoked',
  UNKNOWN = 'unknown',
}

/**
 * CRL Revocation Reason Codes (RFC 5280)
 */
export enum RevocationReason {
  UNSPECIFIED = 'unspecified',
  KEY_COMPROMISE = 'keyCompromise',
  CA_COMPROMISE = 'caCompromise',
  AFFILIATION_CHANGED = 'affiliationChanged',
  SUPERSEDED = 'superseded',
  CESSATION_OF_OPERATION = 'cessationOfOperation',
  CERTIFICATE_HOLD = 'certificateHold',
  REMOVE_FROM_CRL = 'removeFromCRL',
  PRIVILEGE_WITHDRAWN = 'privilegeWithdrawn',
  AA_COMPROMISE = 'aaCompromise',
}

/**
 * Result of OCSP validation
 */
export interface OcspValidationResult {
  status: OcspStatus;
  revocationDate?: Date;
  revocationReason?: RevocationReason;
  thisUpdate: Date;
  nextUpdate?: Date;
  responderUrl: string;
  rawData: Buffer; // Raw OCSP response for embedding in PDF (mandatory for PAdES-LTV)
  certificateSerialNumber?: string;
  /** Why the status is UNKNOWN (no responder, unverifiable response, ...). */
  failureReason?: string;
}

/**
 * Result of CRL validation
 */
export interface CrlValidationResult {
  isRevoked: boolean;
  revocationDate?: Date;
  revocationReason?: RevocationReason;
  crlUrl: string;
  thisUpdate: Date;
  nextUpdate: Date;
  rawData: Buffer; // Raw CRL data for embedding in PDF (mandatory for PAdES-LTV)
  certificateSerialNumber: string;
}

/**
 * Unified revocation status result
 * Used by the orchestrator service to return a consistent result
 */
export interface RevocationStatus {
  isRevoked: boolean;
  revocationDate?: Date;
  revocationReason?: RevocationReason;
  checkedAt: Date;
  method: 'ocsp' | 'crl';
  responderUrl?: string; // For OCSP
  crlUrl?: string; // For CRL
  rawData?: Buffer; // Raw OCSP response or CRL for PDF embedding
  certificateSerialNumber: string;
  issuerName: string;
}

/**
 * Certificate information extracted for validation
 */
export interface CertificateInfo {
  serialNumber: string;
  issuerName: string;
  subjectName: string;
  notBefore: Date;
  notAfter: Date;
  ocspUrls: string[];
  crlUrls: string[];
}

/**
 * Cache entry for CRL
 */
export interface CrlCacheEntry {
  crlData: Buffer;
  thisUpdate: Date;
  nextUpdate: Date;
  cachedAt: Date;
}

/**
 * Configuration for revocation checking
 */
export interface RevocationCheckConfig {
  enableOcsp: boolean;
  enableCrl: boolean;
  ocspTimeoutMs: number;
  crlTimeoutMs: number;
  enableCrlCache: boolean;
  blockOnFailure: boolean;
  maxRetries: number;
}

/**
 * Certificate chain for PAdES-LTV
 * Contains all certificates needed for long-term validation
 */
export interface CertificateChain {
  endEntityCert: Buffer; // Certificate of the signer (DER format)
  intermediateCerts: Buffer[]; // Intermediate certificates (DER format)
  rootCert?: Buffer; // Root certificate (AC Raiz ICP-Brasil) (DER format)
}

/**
 * LTV (Long Term Validation) data for embedding in PDF
 * Contains all information needed to validate a signature in the future
 */
export interface LTVData {
  certificateChain: CertificateChain;
  revocationStatus: RevocationStatus;
  signatureFieldName: string;
  /**
   * Decoded /Contents of the signature (the CMS, with its zero padding).
   * The VRI key is the uppercase hex SHA-1 of these bytes.
   */
  signatureContents?: Buffer;
}
