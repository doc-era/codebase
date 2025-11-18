import { SignatureAuthMethod } from '../../../../../database/models/signature.model';

/**
 * Interface for signature providers
 * Allows different signature methods (email/password, ICP Brasil certificates, etc.)
 */
export interface SignatureInfo {
  name: string;
  email: string;
  signedAt: Date;
  authenticationMethod: string;
  certificateInfo?: {
    issuer?: string;
    validFrom?: Date;
    validUntil?: Date;
    serialNumber?: string;
  };
  additionalInfo?: Record<string, unknown>;
  position?: {
    page: number;
    x: number;
    y: number;
    width: number;
    height: number;
  };
  signatureImageBuffer?: Buffer; // PNG image buffer for custom signature
}

export interface ISignatureProvider {
  /**
   * Render signature information for display in PDF
   * @param signature - The signature data
   * @returns Formatted text to be rendered in PDF
   */
  renderSignatureInfo(signature: SignatureInfo): string[];

  /**
   * Get signature metadata for storage
   * @param signature - The signature data
   * @returns Metadata object
   */
  getSignatureMetadata(signature: SignatureInfo): Record<string, unknown>;

  /**
   * Get the authentication method label for display
   * @param authMethod - The authentication method
   * @returns Human-readable label
   */
  getAuthMethodLabel(authMethod: SignatureAuthMethod): string;
}
