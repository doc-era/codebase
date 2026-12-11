import type { Locale } from '@doc-era/i18n';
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

/** Language and time zone the signature text is rendered in. */
export interface SignatureRenderFormat {
  locale: Locale;
  timeZone: string;
}

export interface ISignatureProvider {
  /**
   * Render signature information for display in PDF
   * @param signature - The signature data
   * @param format - Language and time zone of the text
   * @returns Formatted text to be rendered in PDF
   */
  renderSignatureInfo(
    signature: SignatureInfo,
    format: SignatureRenderFormat,
  ): string[];

  /**
   * Get signature metadata for storage
   * @param signature - The signature data
   * @returns Metadata object
   */
  getSignatureMetadata(signature: SignatureInfo): Record<string, unknown>;

  /**
   * Get the authentication method label for display
   * @param authMethod - The authentication method
   * @param locale - Language of the label (default pt-BR)
   * @returns Human-readable label
   */
  getAuthMethodLabel(authMethod: SignatureAuthMethod, locale?: Locale): string;
}
