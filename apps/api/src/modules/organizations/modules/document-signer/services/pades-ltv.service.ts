import { Injectable, Logger } from '@nestjs/common';
import {
  PDFDocument,
  PDFDict,
  PDFName,
  PDFRef,
  PDFString,
} from 'pdf-lib-incremental-save';
import { LTVData } from '../types/revocation.types';
import * as crypto from 'crypto';

type StoredStreams = { buffers: Buffer[]; refs: PDFRef[] };

/**
 * Service for adding PAdES-LTV (Long Term Validation) information to signed PDFs
 * Implements ETSI TS 102 778-4 (PAdES Part 4: LTV Profile)
 *
 * This service uses incremental save to add DSS without invalidating existing signatures
 *
 * This service creates a DSS (Document Security Store) in the PDF containing:
 * - Certificate chains
 * - OCSP responses
 * - CRLs (Certificate Revocation Lists)
 * - VRI (Validation Related Information) mapping each signature to its validation data
 */
@Injectable()
export class PadesLtvService {
  private readonly logger = new Logger(PadesLtvService.name);

  /**
   * Add LTV (Long Term Validation) information to a signed PDF using incremental save
   * This embeds OCSP responses, CRLs, and certificate chains WITHOUT invalidating signatures
   * enabling future validation even when servers are offline
   *
   * @param signedPdfBuffer - PDF already digitally signed
   * @param ltvDataArray - Array of LTV data for each signature
   * @returns PDF with DSS (Document Security Store) embedded incrementally
   */
  public async addLtvToPdf(
    signedPdfBuffer: Buffer,
    ltvDataArray: LTVData[],
  ): Promise<Buffer> {
    try {
      this.logger.log(
        `Adding LTV information for ${ltvDataArray.length} signature(s) using incremental save`,
      );

      // Load signed PDF
      const pdfDoc = await PDFDocument.load(signedPdfBuffer, {
        updateMetadata: false,
      });

      // CRITICAL: Create snapshot before making any modifications
      // This allows incremental save which preserves existing signatures
      const snapshot = pdfDoc.takeSnapshot();
      this.logger.debug('Created PDF snapshot for incremental save');

      // Get or create DSS dictionary
      const catalog = pdfDoc.catalog;
      let dssDict = catalog.lookup(PDFName.of('DSS')) as PDFDict | undefined;

      if (!dssDict || !(dssDict instanceof PDFDict)) {
        // The DSS must be an indirect object (new objects are always written
        // by the incremental save) and the catalog that points to it must be
        // re-written too, otherwise the update is empty.
        dssDict = pdfDoc.context.obj({}) as PDFDict;
        catalog.set(PDFName.of('DSS'), pdfDoc.context.register(dssDict));
        snapshot.markObjForSave(catalog);
        this.logger.debug('Created new DSS dictionary');
      } else {
        const dssRef = catalog.get(PDFName.of('DSS'));
        if (dssRef instanceof PDFRef) {
          snapshot.markRefForSave(dssRef);
        } else {
          snapshot.markObjForSave(catalog); // DSS stored inline in the catalog
        }
        this.logger.debug('DSS dictionary already exists, will update');
      }

      // Collect all validation data
      const allCerts: Buffer[] = [];
      const allOcsps: Buffer[] = [];
      const allCrls: Buffer[] = [];

      // Process each signature's LTV data
      for (const ltvData of ltvDataArray) {
        // Collect certificates
        allCerts.push(ltvData.certificateChain.endEntityCert);
        allCerts.push(...ltvData.certificateChain.intermediateCerts);

        if (ltvData.certificateChain.rootCert) {
          allCerts.push(ltvData.certificateChain.rootCert);
        }

        // Collect revocation data based on method used
        if (
          ltvData.revocationStatus.method === 'ocsp' &&
          ltvData.revocationStatus.rawData
        ) {
          allOcsps.push(ltvData.revocationStatus.rawData);
          this.logger.debug(
            `Added OCSP response for ${ltvData.signatureFieldName}`,
          );
        } else if (
          ltvData.revocationStatus.method === 'crl' &&
          ltvData.revocationStatus.rawData
        ) {
          allCrls.push(ltvData.revocationStatus.rawData);
          this.logger.debug(`Added CRL for ${ltvData.signatureFieldName}`);
        }
      }

      // Remove duplicates from certificates (same cert might appear in multiple chains)
      const uniqueCerts = this.removeDuplicateBuffers(allCerts);
      const uniqueOcsps = this.removeDuplicateBuffers(allOcsps);
      const uniqueCrls = this.removeDuplicateBuffers(allCrls);

      this.logger.debug(
        `Total validation data: ${uniqueCerts.length} cert(s), ${uniqueOcsps.length} OCSP(s), ${uniqueCrls.length} CRL(s)`,
      );

      // Add /Certs array to DSS
      const certRefs = this.registerStreams(pdfDoc, uniqueCerts);
      const ocspRefs = this.registerStreams(pdfDoc, uniqueOcsps);
      const crlRefs = this.registerStreams(pdfDoc, uniqueCrls);

      if (uniqueCerts.length > 0) {
        dssDict.set(PDFName.of('Certs'), pdfDoc.context.obj(certRefs));
        this.logger.debug(
          `✅ Added ${uniqueCerts.length} certificate(s) to DSS`,
        );
      }

      // Add /OCSPs array to DSS
      if (uniqueOcsps.length > 0) {
        dssDict.set(PDFName.of('OCSPs'), pdfDoc.context.obj(ocspRefs));
        this.logger.debug(
          `✅ Added ${uniqueOcsps.length} OCSP response(s) to DSS`,
        );
      }

      // Add /CRLs array to DSS
      if (uniqueCrls.length > 0) {
        dssDict.set(PDFName.of('CRLs'), pdfDoc.context.obj(crlRefs));
        this.logger.debug(`✅ Added ${uniqueCrls.length} CRL(s) to DSS`);
      }

      // Add /VRI (Validation Related Information) for each signature
      const vriDict = this.createVriDictionary(
        pdfDoc,
        ltvDataArray,
        { buffers: uniqueCerts, refs: certRefs },
        { buffers: uniqueOcsps, refs: ocspRefs },
        { buffers: uniqueCrls, refs: crlRefs },
      );

      if (vriDict) {
        dssDict.set(PDFName.of('VRI'), vriDict);
        this.logger.debug('✅ Added VRI dictionary to DSS');
      }

      // CRITICAL: Use incremental save to preserve existing signatures
      // saveIncremental returns only the new changes, not the entire PDF
      this.logger.debug('Performing incremental save...');
      const incrementalBytes = await pdfDoc.saveIncremental(snapshot);

      // Concatenate original PDF + incremental changes
      // This preserves the byte-exact original content including signatures
      const finalPdfBuffer = Buffer.concat([
        signedPdfBuffer,
        Buffer.from(incrementalBytes),
      ]);

      this.logger.debug(
        '✅ Successfully added PAdES-LTV information to PDF using incremental save',
      );
      this.logger.debug(`   Original size: ${signedPdfBuffer.length} bytes`);
      this.logger.debug(
        `   Incremental data: ${incrementalBytes.length} bytes`,
      );
      this.logger.debug(`   Final size: ${finalPdfBuffer.length} bytes`);

      return finalPdfBuffer;
    } catch (error) {
      this.logger.error('Failed to add LTV to PDF', error);
      throw error;
    }
  }

  /**
   * Register each buffer as a stream object. Streams can only be referenced
   * indirectly, and the VRI points at the same objects as the DSS arrays.
   */
  private registerStreams(pdfDoc: PDFDocument, buffers: Buffer[]): PDFRef[] {
    return buffers.map((buffer) =>
      pdfDoc.context.register(pdfDoc.context.stream(buffer)),
    );
  }

  /**
   * Create VRI (Validation Related Information) dictionary
   * (ETSI EN 319 142-1, 5.4.2.2): one entry per signature, keyed by the
   * uppercase hex SHA-1 of the signature's /Contents, whose /Cert, /OCSP and
   * /CRL arrays reference the stream objects stored in the DSS.
   */
  private createVriDictionary(
    pdfDoc: PDFDocument,
    ltvDataArray: LTVData[],
    certs: StoredStreams,
    ocsps: StoredStreams,
    crls: StoredStreams,
  ): PDFDict | null {
    try {
      const vriDict = pdfDoc.context.obj({}) as PDFDict;

      for (const ltvData of ltvDataArray) {
        if (!ltvData.signatureContents?.length) {
          this.logger.warn(
            `No signature /Contents for ${ltvData.signatureFieldName}; skipping its VRI entry`,
          );
          continue;
        }

        const sigHash = crypto
          .createHash('sha1')
          .update(ltvData.signatureContents)
          .digest('hex')
          .toUpperCase();

        this.logger.debug(
          `Creating VRI entry for signature ${ltvData.signatureFieldName} (hash: ${sigHash})`,
        );

        const vriEntry = pdfDoc.context.obj({}) as PDFDict;

        const certRefs = this.findRefs(certs, [
          ltvData.certificateChain.endEntityCert,
          ...ltvData.certificateChain.intermediateCerts,
          ...(ltvData.certificateChain.rootCert
            ? [ltvData.certificateChain.rootCert]
            : []),
        ]);
        if (certRefs.length > 0) {
          vriEntry.set(PDFName.of('Cert'), pdfDoc.context.obj(certRefs));
        }

        const { method, rawData } = ltvData.revocationStatus;
        if (rawData) {
          const [key, stored] =
            method === 'ocsp' ? ['OCSP', ocsps] : ['CRL', crls];
          const refs = this.findRefs(stored, [rawData]);
          if (refs.length > 0) {
            vriEntry.set(PDFName.of(key), pdfDoc.context.obj(refs));
          }
        }

        // TU (Time of Update) - when validation was performed
        const tuDate = this.formatPdfDate(ltvData.revocationStatus.checkedAt);
        vriEntry.set(PDFName.of('TU'), PDFString.of(`D:${tuDate}`));

        vriDict.set(PDFName.of(sigHash), vriEntry);
      }

      return vriDict;
    } catch (error) {
      this.logger.error('Failed to create VRI dictionary', error);
      return null;
    }
  }

  /** References of the stored streams holding `targets`, without repeats. */
  private findRefs(stored: StoredStreams, targets: Buffer[]): PDFRef[] {
    const refs: PDFRef[] = [];
    for (const target of targets) {
      const index = stored.buffers.findIndex((buf) => buf.equals(target));
      if (index >= 0 && !refs.includes(stored.refs[index])) {
        refs.push(stored.refs[index]);
      }
    }
    return refs;
  }

  /**
   * Remove duplicate buffers from array
   * Compares buffer contents for equality
   */
  private removeDuplicateBuffers(buffers: Buffer[]): Buffer[] {
    const unique: Buffer[] = [];

    for (const buffer of buffers) {
      const isDuplicate = unique.some((existing) => existing.equals(buffer));
      if (!isDuplicate) {
        unique.push(buffer);
      }
    }

    return unique;
  }

  /**
   * Format date for PDF (D:YYYYMMDDHHmmssZ)
   * PDF date format as specified in PDF Reference
   */
  private formatPdfDate(date: Date): string {
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    const hours = String(date.getUTCHours()).padStart(2, '0');
    const minutes = String(date.getUTCMinutes()).padStart(2, '0');
    const seconds = String(date.getUTCSeconds()).padStart(2, '0');

    return `${year}${month}${day}${hours}${minutes}${seconds}Z`;
  }
}
