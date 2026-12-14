import { MessageKey } from '@doc-era/i18n';
import { Injectable, Logger } from '@nestjs/common';
import * as forge from 'node-forge';
import { CertificateType } from '../../../../../database/models/user-certificate.model';
import { getP12Certificates } from '../../../../../shared/utils/p12-certificates';

export interface CertificateValidationResult {
  isValid: boolean;
  errorCode?: MessageKey;
  errorParams?: Record<string, unknown>;
  certificateInfo?: {
    subjectName: string;
    issuerName: string;
    validFrom: Date;
    validUntil: Date;
    isExpired: boolean;
    serialNumber: string;
    certificateType: CertificateType;
    metadata: Record<string, any>;
  };
}

@Injectable()
export class CertificateValidationService {
  private readonly logger = new Logger(CertificateValidationService.name);

  /**
   * Validate and extract information from a P12/PFX certificate
   * This method does NOT throw errors - it returns validation result with an error code if needed
   */
  public validateCertificate(
    certificateBase64: string,
    password: string,
  ): CertificateValidationResult {
    try {
      // Decode base64 to binary
      const certificateBinary = Buffer.from(certificateBase64, 'base64');
      const der = certificateBinary.toString('binary');

      // Parse P12/PFX
      const p12Asn1 = forge.asn1.fromDer(der);
      const p12 = forge.pkcs12.pkcs12FromAsn1(p12Asn1, password);

      // Get certificate bags
      const certBags = p12.getBags({ bagType: forge.pki.oids.certBag });
      const certBag = certBags[forge.pki.oids.certBag];

      if (!certBag || certBag.length === 0) {
        return {
          isValid: false,
          errorCode: 'errors.certificates.noneInFile',
        };
      }

      if (!certBag.some((bag) => bag.cert)) {
        return {
          isValid: false,
          errorCode: 'errors.certificates.corrupt',
        };
      }

      // The user's certificate is the one that matches the private key; some
      // exporters list the CA first.
      const cert = getP12Certificates(p12).signer;

      // Extract certificate information
      const subjectName = this.formatDistinguishedName(cert.subject);
      const issuerName = this.formatDistinguishedName(cert.issuer);
      const validFrom = cert.validity.notBefore;
      const validUntil = cert.validity.notAfter;
      const now = new Date();
      const isExpired = now > validUntil || now < validFrom;
      const serialNumber = cert.serialNumber;

      // Extract metadata (CPF/CNPJ, certificate type, etc)
      const metadata = this.extractMetadata(cert);

      // Determine certificate type
      const certificateType = this.determineCertificateType(cert, metadata);

      return {
        isValid: true,
        certificateInfo: {
          subjectName,
          issuerName,
          validFrom,
          validUntil,
          isExpired,
          serialNumber,
          certificateType,
          metadata,
        },
      };
    } catch (error) {
      this.logger.warn(`Certificate validation failed: ${error.message}`);

      // Common error messages
      if (error.message.includes('Invalid password')) {
        return {
          isValid: false,
          errorCode: 'errors.certificates.wrongPassword',
        };
      }

      if (error.message.includes('Cannot read PKCS#12')) {
        return {
          isValid: false,
          errorCode: 'errors.certificates.fileCorrupt',
        };
      }

      return {
        isValid: false,
        errorCode: 'errors.certificates.validationFailed',
        errorParams: { detail: error.message },
      };
    }
  }

  /**
   * Format distinguished name to string
   */
  private formatDistinguishedName(dn: any): string {
    const attributes: string[] = [];

    if (dn.attributes) {
      for (const attr of dn.attributes) {
        if (attr.name && attr.value) {
          attributes.push(`${attr.shortName || attr.name}=${attr.value}`);
        }
      }
    }

    return attributes.join(', ');
  }

  /**
   * Extract metadata from certificate (CPF, CNPJ, etc)
   */
  private extractMetadata(cert: any): Record<string, any> {
    const metadata: Record<string, any> = {};

    try {
      // Extract CPF/CNPJ from subject alternative name or subject
      const subjectAttrs = cert.subject.attributes;

      for (const attr of subjectAttrs) {
        // Common name often contains CPF/CNPJ
        if (attr.shortName === 'CN' && attr.value) {
          // ICP-Brasil CN is "NAME:<CPF>" (e-CPF, 11 digits) or
          // "NAME:<CNPJ>" (e-CNPJ, 14 digits). Match whole digit runs so the
          // first 11 digits of a CNPJ are not taken as a CPF.
          const cnpjMatch = attr.value.match(/(?<!\d)\d{14}(?!\d)/);
          const cpfMatch = attr.value.match(/(?<!\d)\d{11}(?!\d)/);
          if (cnpjMatch) {
            metadata.cnpj = cnpjMatch[0];
            metadata.documentType = 'e-CNPJ';
          } else if (cpfMatch) {
            metadata.cpf = cpfMatch[0];
            metadata.documentType = 'e-CPF';
          }
        }

        // Extract other useful attributes
        if (attr.shortName === 'O') {
          metadata.organization = attr.value;
        }
        if (attr.shortName === 'OU') {
          metadata.organizationalUnit = attr.value;
        }
      }

      // Check if it's ICP-Brasil
      const issuerAttrs = cert.issuer.attributes;
      for (const attr of issuerAttrs) {
        if (attr.value && attr.value.includes('ICP-Brasil')) {
          metadata.isICPBrasil = true;
          break;
        }
      }
    } catch (error) {
      this.logger.warn(`Error extracting metadata: ${error.message}`);
    }

    return metadata;
  }

  /**
   * Determine certificate type (A1, A3, or UNKNOWN)
   */
  private determineCertificateType(
    cert: any,
    metadata: Record<string, any>,
  ): CertificateType {
    try {
      // A3 certificates are usually stored in hardware (smart cards, tokens)
      // A1 certificates are software-based
      // Since we received a P12/PFX file, it's most likely A1
      // However, it could be an exported A3 certificate

      // Check key usage extensions
      const extensions = cert.extensions;
      if (extensions) {
        for (const ext of extensions) {
          if (ext.name === 'keyUsage') {
            // A3 typically has non-repudiation
            if (ext.nonRepudiation) {
              return CertificateType.A3;
            }
          }
        }
      }

      // If it's ICP-Brasil and has CPF/CNPJ, it's likely A1 (software)
      if (metadata.isICPBrasil && (metadata.cpf || metadata.cnpj)) {
        return CertificateType.A1;
      }

      return CertificateType.UNKNOWN;
    } catch (error) {
      this.logger.warn(`Error determining certificate type: ${error.message}`);
      return CertificateType.UNKNOWN;
    }
  }
}
