import { Injectable, Logger } from '@nestjs/common';
import { PDFDocument, PDFDict, PDFName, PDFHexString, PDFArray } from 'pdf-lib';
import * as forge from 'node-forge';

export interface ExtractedSignatureInfo {
  signerName: string | null;
  signerOrganization: string | null;
  signingTime: Date | null;
  certificateIssuer: string | null;
  certificateSerialNumber: string | null;
  certificateValidFrom: Date | null;
  certificateValidTo: Date | null;
  signatureReason: string | null;
  signatureLocation: string | null;
  signatureContactInfo: string | null;
  signatureFieldName: string | null;
  metadata: Record<string, any> | null;
  extractionError: string | null;
}

/**
 * Service for extracting existing digital signatures from PDF documents
 * Uses pdf-lib for PDF parsing and node-forge for certificate parsing
 */
@Injectable()
export class PdfSignatureExtractorService {
  private readonly logger = new Logger(PdfSignatureExtractorService.name);

  /**
   * Extract all digital signatures found in a PDF document
   * @param pdfBuffer - PDF file buffer
   * @returns Array of extracted signature information
   */
  async extractSignatures(
    pdfBuffer: Buffer,
  ): Promise<ExtractedSignatureInfo[]> {
    try {
      const pdfDoc = await PDFDocument.load(pdfBuffer, {
        ignoreEncryption: true,
        updateMetadata: false,
      });

      const signatures: ExtractedSignatureInfo[] = [];

      // Get the AcroForm (forms) from the PDF catalog
      const form = pdfDoc.catalog.lookup(PDFName.of('AcroForm'));
      if (!form || !(form instanceof PDFDict)) {
        this.logger.debug('No AcroForm found in PDF - no signature fields');
        return signatures;
      }

      // Get the Fields array from AcroForm
      const fields = form.lookup(PDFName.of('Fields'));
      if (!fields || !(fields instanceof PDFArray)) {
        this.logger.debug('No Fields found in AcroForm');
        return signatures;
      }

      // Iterate through all fields looking for signature fields
      for (let i = 0; i < fields.size(); i++) {
        const field = fields.lookup(i);
        if (!(field instanceof PDFDict)) {
          continue;
        }

        // Check if this is a signature field (type /Sig)
        const fieldType = field.lookup(PDFName.of('FT'));
        if (
          !fieldType ||
          !(fieldType instanceof PDFName) ||
          fieldType.asString() !== '/Sig'
        ) {
          continue;
        }

        // Extract signature info from this field
        const signatureInfo = await this.extractSignatureFromField(field);
        if (signatureInfo) {
          signatures.push(signatureInfo);
        }
      }

      this.logger.debug(`Extracted ${signatures.length} signature(s) from PDF`);
      return signatures;
    } catch (error) {
      this.logger.error('Error extracting signatures from PDF', error.stack);
      // Return empty array instead of throwing to not break the upload process
      return [];
    }
  }

  /**
   * Extract signature information from a signature field
   */
  private async extractSignatureFromField(
    field: PDFDict,
  ): Promise<ExtractedSignatureInfo | null> {
    try {
      // Get field name
      const fieldName = this.getFieldName(field);

      // Get the signature value dictionary
      const sigValue = field.lookup(PDFName.of('V'));
      if (!sigValue || !(sigValue instanceof PDFDict)) {
        this.logger.debug(
          `Signature field ${fieldName} has no value (unsigned placeholder)`,
        );
        return null;
      }

      // Extract basic signature metadata from the signature dictionary
      const reason = this.extractStringValue(sigValue, 'Reason');
      const location = this.extractStringValue(sigValue, 'Location');
      const contactInfo = this.extractStringValue(sigValue, 'ContactInfo');
      const name = this.extractStringValue(sigValue, 'Name');

      // Extract signing time (M = modification date)
      const signingTime = this.extractDateValue(sigValue, 'M');

      // Try to extract certificate information from Contents (PKCS#7 data)
      const contents = sigValue.lookup(PDFName.of('Contents'));
      let certificateInfo: Partial<ExtractedSignatureInfo> = {};

      if (contents && contents instanceof PDFHexString) {
        certificateInfo = await this.extractCertificateInfo(contents.asBytes());
      }

      return {
        signerName: name || certificateInfo.signerName || null,
        signerOrganization: certificateInfo.signerOrganization || null,
        signingTime: signingTime,
        certificateIssuer: certificateInfo.certificateIssuer || null,
        certificateSerialNumber:
          certificateInfo.certificateSerialNumber || null,
        certificateValidFrom: certificateInfo.certificateValidFrom || null,
        certificateValidTo: certificateInfo.certificateValidTo || null,
        signatureReason: reason,
        signatureLocation: location,
        signatureContactInfo: contactInfo,
        signatureFieldName: fieldName,
        metadata: {
          hasContents: !!contents,
          subFilter: this.extractStringValue(sigValue, 'SubFilter'),
          filter: this.extractStringValue(sigValue, 'Filter'),
        },
        extractionError: null,
      };
    } catch (error) {
      this.logger.error('Error extracting signature from field', error.stack);
      return {
        signerName: null,
        signerOrganization: null,
        signingTime: null,
        certificateIssuer: null,
        certificateSerialNumber: null,
        certificateValidFrom: null,
        certificateValidTo: null,
        signatureReason: null,
        signatureLocation: null,
        signatureContactInfo: null,
        signatureFieldName: this.getFieldName(field),
        metadata: null,
        extractionError: error.message,
      };
    }
  }

  /**
   * Extract certificate information from PKCS#7/CMS signature data
   */
  private async extractCertificateInfo(
    signatureBytes: Uint8Array,
  ): Promise<Partial<ExtractedSignatureInfo>> {
    try {
      // /Contents is a fixed-size placeholder: the CMS blob is followed by
      // zero padding, so stop parsing at the end of the first DER value.
      // (@types/node-forge only declares the legacy boolean `strict` arg.)
      const signatureBuffer = Buffer.from(signatureBytes);
      const p7Asn1 = forge.asn1.fromDer(signatureBuffer.toString('binary'), {
        parseAllBytes: false,
      } as unknown as boolean);
      const p7 = forge.pkcs7.messageFromAsn1(p7Asn1) as any;

      // Get the signing certificate (first certificate in the chain)
      const certs = p7.certificates || [];
      if (!Array.isArray(certs) || certs.length === 0) {
        this.logger.debug('No certificates found in PKCS#7 signature');
        return {};
      }

      const signerCert = certs[0];

      // Extract signer information from certificate subject
      const subject = signerCert.subject.attributes;
      const signerName = this.getCertificateAttribute(subject, 'CN'); // Common Name
      const signerOrganization = this.getCertificateAttribute(subject, 'O'); // Organization

      // Extract issuer information
      const issuer = signerCert.issuer.attributes;
      const issuerCN = this.getCertificateAttribute(issuer, 'CN');
      const issuerO = this.getCertificateAttribute(issuer, 'O');
      const certificateIssuer = issuerCN || issuerO || null;

      // Extract certificate serial number
      const serialNumber = signerCert.serialNumber;

      // Extract validity dates
      const validFrom = signerCert.validity.notBefore;
      const validTo = signerCert.validity.notAfter;

      return {
        signerName,
        signerOrganization,
        certificateIssuer,
        certificateSerialNumber: serialNumber,
        certificateValidFrom: validFrom,
        certificateValidTo: validTo,
      };
    } catch (error) {
      this.logger.debug(
        'Failed to parse PKCS#7 certificate data',
        error.message,
      );
      return {};
    }
  }

  /**
   * Get a certificate attribute by short name (e.g., 'CN', 'O', 'C')
   */
  private getCertificateAttribute(
    attributes: forge.pki.CertificateField[],
    shortName: string,
  ): string | null {
    const attr = attributes.find((a) => a.shortName === shortName);
    if (!attr?.value) return null;

    // Handle value being either string or array
    if (typeof attr.value === 'string') {
      return attr.value;
    }

    return null;
  }

  /**
   * Extract string value from PDF dictionary
   */
  private extractStringValue(dict: PDFDict, key: string): string | null {
    try {
      const value = dict.lookup(PDFName.of(key));
      if (!value) return null;

      // Handle different PDF string types
      if ('decodeText' in value && typeof value.decodeText === 'function') {
        return value.decodeText();
      }

      if ('asString' in value && typeof value.asString === 'function') {
        return value.asString();
      }

      return null;
    } catch {
      return null;
    }
  }

  /**
   * Extract date value from PDF dictionary
   */
  private extractDateValue(dict: PDFDict, key: string): Date | null {
    try {
      const value = this.extractStringValue(dict, key);
      if (!value) return null;

      // PDF dates are in format: D:YYYYMMDDHHmmSSOHH'mm' where the offset is
      // optional and may be just "Z" (as written by @signpdf).
      // Examples: D:20230315120000-03'00', D:20230315120000Z
      const match = value.match(
        /D:(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:([-+Z])(?:(\d{2})'?(\d{2})?'?)?)?/,
      );

      if (match) {
        const [
          ,
          year,
          month,
          day,
          hour,
          minute,
          second,
          tzSign,
          tzHour,
          tzMinute,
        ] = match;
        const dateStr = `${year}-${month}-${day}T${hour}:${minute}:${second}`;

        let timezone = 'Z';
        if ((tzSign === '+' || tzSign === '-') && tzHour) {
          timezone = `${tzSign}${tzHour}:${tzMinute ?? '00'}`;
        }

        return new Date(`${dateStr}${timezone}`);
      }

      // Try parsing as regular date if not in PDF format
      const parsed = new Date(value);
      return isNaN(parsed.getTime()) ? null : parsed;
    } catch {
      return null;
    }
  }

  /**
   * Get field name from field dictionary
   */
  private getFieldName(field: PDFDict): string | null {
    try {
      const tValue = field.lookup(PDFName.of('T'));
      if (!tValue) return null;

      if ('decodeText' in tValue && typeof tValue.decodeText === 'function') {
        return tValue.decodeText();
      }

      if ('asString' in tValue && typeof tValue.asString === 'function') {
        return tValue.asString();
      }

      return null;
    } catch {
      return null;
    }
  }
}
