import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'node:fs';
import { P12Signer } from '@signpdf/signer-p12';
import { plainAddPlaceholder } from '@signpdf/placeholder-plain';
import SignPdf from '@signpdf/signpdf';
import { SUBFILTER_ETSI_CADES_DETACHED } from '@signpdf/utils';
import { CertificateRevocationCheckerService } from './certificate-revocation-checker.service';
import { CertificateChainExtractorService } from './certificate-chain-extractor.service';
import { RevocationStatus, CertificateChain } from '../types/revocation.types';
import {
  SignaturePolicyInfo,
  determineSignaturePolicy,
  getSignaturePolicyInfo,
} from '../types/signature-policy.types';
import { getConfigFlag } from '../../../../../shared/utils/config-flag';
import { I18nService } from '../../../../../shared/i18n/i18n.service';
import { defaultLocale, type Locale } from '@doc-era/i18n';

/**
 * Service for digitally signing PDF documents with a certificate
 * This ensures document integrity, authenticity, and legal validity
 */
@Injectable()
export class PdfDigitalSignatureService {
  private readonly logger = new Logger(PdfDigitalSignatureService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly certificateRevocationChecker: CertificateRevocationCheckerService,
    private readonly certificateChainExtractor: CertificateChainExtractorService,
    private readonly i18n: I18nService,
  ) {}

  /**
   * Load platform certificate from base64 string
   * This is used in containerized environments where the certificate
   * is injected as an environment variable
   *
   * @returns Certificate buffer or null if not configured
   */
  private loadCertificateFromBase64(): Buffer | null {
    const base64Cert = this.configService.get<string>(
      'PDF_SIGNATURE_CERTIFICATE_BASE64',
    );

    if (!base64Cert) {
      return null;
    }

    try {
      return Buffer.from(base64Cert, 'base64');
    } catch (error) {
      this.logger.error('Failed to decode base64 certificate', error);
      throw new Error('Invalid base64 certificate format');
    }
  }

  /**
   * Load platform certificate from filesystem
   * This is used in local development environments
   *
   * @returns Certificate buffer or null if not configured
   */
  private loadCertificateFromFile(): Buffer | null {
    const certificatePath = this.configService.get<string>(
      'PDF_SIGNATURE_CERTIFICATE_PATH',
    );

    if (!certificatePath) {
      return null;
    }

    if (!fs.existsSync(certificatePath)) {
      this.logger.error(`Certificate file not found: ${certificatePath}`);
      throw new Error(`Certificate file not found: ${certificatePath}`);
    }

    return fs.readFileSync(certificatePath);
  }

  /**
   * Digitally sign a PDF document using a P12/PFX certificate
   * This creates a cryptographic signature that:
   * - Guarantees document integrity (not tampered)
   * - Proves authenticity (signed by your platform or user)
   * - Provides non-repudiation (cannot deny authorship)
   * - Follows PAdES standards for legal validity
   * - Includes ICP-Brasil signature policy OID
   *
   * @param pdfBuffer - PDF buffer to sign
   * @param certificateData - Optional user certificate (if not provided, uses platform certificate)
   * @returns Object with signed PDF buffer, revocation status, certificate chain, signature field name, and policy info
   */
  public async signPdf(
    pdfBuffer: Buffer,
    certificateData?: {
      certificateBuffer: Buffer;
      password: string;
      signerName?: string;
      signerEmail?: string;
    },
    /** Language of the signature's reason/location (the organization's). */
    locale: Locale = defaultLocale,
  ): Promise<{
    signedPdf: Buffer;
    revocationStatus: RevocationStatus;
    certificateChain: CertificateChain;
    signatureFieldName: string;
    /** Decoded /Contents of the signature just added (keys its VRI entry). */
    signatureContents: Buffer;
    signaturePolicy: SignaturePolicyInfo;
  }> {
    let certificateBuffer: Buffer;
    let certificatePassword: string;
    let signerName: string;
    let signerEmail: string;

    if (certificateData) {
      // Use provided user certificate
      certificateBuffer = certificateData.certificateBuffer;
      certificatePassword = certificateData.password;
      const defaultSigner = this.i18n.t(locale, 'pdf.pades.defaultSigner');
      signerName = certificateData.signerName || defaultSigner;
      signerEmail = certificateData.signerEmail || defaultSigner;
    } else {
      // Load platform certificate
      // Priority 1: Base64 from environment (for containers)
      // Priority 2: File path (for local development)
      const base64Buffer = this.loadCertificateFromBase64();
      const fileBuffer = base64Buffer ? null : this.loadCertificateFromFile();

      certificateBuffer = base64Buffer || fileBuffer;

      if (!certificateBuffer) {
        throw new Error(
          'PDF digital signature certificate not configured. ' +
            'Set either PDF_SIGNATURE_CERTIFICATE_BASE64 or PDF_SIGNATURE_CERTIFICATE_PATH',
        );
      }

      certificatePassword = this.configService.get<string>(
        'PDF_SIGNATURE_CERTIFICATE_PASSWORD',
      );

      if (!certificatePassword) {
        throw new Error('PDF_SIGNATURE_CERTIFICATE_PASSWORD not configured');
      }

      signerName = this.configService.get<string>('PLATFORM_NAME', 'Doc Era');
      signerEmail = this.configService.get<string>(
        'PLATFORM_CONTACT_EMAIL',
        'contato@docera.com.br',
      );

      this.logger.log(
        `Loaded platform certificate from ${base64Buffer ? 'base64 env var' : 'file'}`,
      );
    }

    // NEW: Validate certificate revocation status BEFORE signing
    this.logger.debug('Checking certificate revocation status...');
    const revocationStatus =
      await this.certificateRevocationChecker.checkRevocationStatus(
        certificateBuffer,
        certificatePassword,
      );

    if (revocationStatus.isRevoked) {
      const errorMsg =
        `Certificado revogado em ${revocationStatus.revocationDate?.toISOString()}. ` +
        `Razão: ${revocationStatus.revocationReason || 'não especificada'}. ` +
        `Método de verificação: ${revocationStatus.method.toUpperCase()}`;

      this.logger.error(errorMsg);
      throw new BadRequestException(errorMsg);
    }

    this.logger.debug(
      `Certificate is VALID (checked via ${revocationStatus.method.toUpperCase()})`,
    );

    // Extract certificate chain for PAdES-LTV
    this.logger.debug('Extracting certificate chain for LTV...');
    const certificateChain = await this.certificateChainExtractor.extractChain(
      certificateBuffer,
      certificatePassword,
    );

    this.logger.debug(
      `Extracted certificate chain: 1 end-entity + ${certificateChain.intermediateCerts.length} intermediate(s)` +
        (certificateChain.rootCert ? ' + root certificate' : ''),
    );

    // Determine signature policy based on enabled features
    const enablePadesLtv = getConfigFlag(
      this.configService,
      'ENABLE_PADES_LTV',
      false,
    );
    const hasTimestamp = false; // TODO: Will be true when TSA is implemented
    const hasRevocationCheck = true; // Always checking revocation

    const policyType = determineSignaturePolicy({
      hasRevocationCheck,
      hasTimestamp,
      hasLTV: enablePadesLtv,
    });

    const signaturePolicy = getSignaturePolicyInfo(policyType);

    this.logger.debug(
      `Using signature policy: ${signaturePolicy.type} (OID: ${signaturePolicy.oid})`,
    );
    this.logger.debug(`  - ${signaturePolicy.description}`);
    this.logger.debug(
      `  - Expected validity: ${signaturePolicy.requirements.minValidityYears} years`,
    );

    // Generate unique signature field name for VRI mapping
    const signatureFieldName = `Signature_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    // Create P12 signer with certificate and password
    const signer = new P12Signer(certificateBuffer, {
      passphrase: certificatePassword,
    });

    const pdfWithPlaceholder = plainAddPlaceholder({
      pdfBuffer,
      reason: this.i18n.t(locale, 'pdf.pades.reason'),
      location: this.i18n.t(locale, 'pdf.pades.location'),
      contactInfo: toPlaceholderText(signerEmail),
      name: toPlaceholderText(signerName),
      appName: toPdfName(
        this.configService.get<string>('PLATFORM_NAME', 'DocEra'),
      ),
      subFilter: SUBFILTER_ETSI_CADES_DETACHED,
      signingTime: new Date(),
    });

    const signedPdf = await SignPdf.sign(pdfWithPlaceholder, signer);

    this.logger.debug(
      `✅ PDF signed successfully (field: ${signatureFieldName})`,
    );
    this.logger.debug(
      `   Policy: ${signaturePolicy.type} (${signaturePolicy.oid})`,
    );

    return {
      signedPdf,
      revocationStatus,
      certificateChain,
      signatureFieldName,
      signatureContents: getLastSignatureContents(signedPdf),
      signaturePolicy,
    };
  }
}

/**
 * Decoded /Contents of the last signature in the file: the one an incremental
 * signing pass just appended. /Contents sits between the two /ByteRange
 * ranges as <hex>.
 */
const getLastSignatureContents = (pdf: Buffer): Buffer => {
  const byteRanges = Array.from(
    pdf
      .toString('latin1')
      .matchAll(/\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/g),
  );
  const last = byteRanges[byteRanges.length - 1];
  if (!last) throw new Error('Signed PDF has no /ByteRange');
  const [start, length, next] = last.slice(1, 4).map(Number);
  return Buffer.from(
    pdf.subarray(start + length + 1, next - 1).toString('latin1'),
    'hex',
  );
};

/**
 * @signpdf/placeholder-plain writes appName verbatim as a PDF name
 * (`/App << /Name /Doc Era >>`), so a space or delimiter makes the signature
 * dictionary unparseable. Escape such characters as #XX (PDF 1.7, 7.3.5).
 */
const toPdfName = (value: string): string =>
  Array.from(Buffer.from(value, 'utf8'))
    .map((byte) => {
      const char = String.fromCharCode(byte);
      return /[A-Za-z0-9._-]/.test(char)
        ? char
        : `#${byte.toString(16).toUpperCase().padStart(2, '0')}`;
    })
    .join('');

/**
 * @signpdf/placeholder-plain UTF-8-encodes the UTF-16 bytes of non-ASCII
 * strings, so "José" ends up as mojibake in /Name and /ContactInfo. Keep these
 * entries ASCII: drop accents and replace anything else with "?".
 */
const toPlaceholderText = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e]/g, '?');
