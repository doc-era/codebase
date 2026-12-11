import { BadRequestException } from '@nestjs/common';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { PDFDocument } from 'pdf-lib';
import {
  buildCrl,
  createPdf,
  createSigner,
  indexOfText,
  networkError,
  signatureContentsOf,
  stubConfig,
  stubHttp,
  stubI18n,
  verifyPdfSignatures,
} from '../../../../../../tests/fixtures/signing';
import { SignaturePolicyType } from '../types/signature-policy.types';
import { CertificateChainExtractorService } from './certificate-chain-extractor.service';
import { CertificateRevocationCheckerService } from './certificate-revocation-checker.service';
import { CrlCacheService } from './crl-cache.service';
import { CrlValidatorService } from './crl-validator.service';
import { OcspValidatorService } from './ocsp-validator.service';
import { PdfDigitalSignatureService } from './pdf-digital-signature.service';
import { PdfSignatureExtractorService } from './pdf-signature-extractor.service';

/**
 * Real sign → extract → verify round trip: the P12 signer, placeholder,
 * revocation checker and chain extractor all run for real; only HTTP is
 * stubbed. Signatures are checked with an independent CMS verifier.
 */
describe('PdfDigitalSignatureService', () => {
  const CRL_URL = 'http://crl.ac-teste.example/ac.crl';

  const buildService = (
    config: Record<string, unknown> = {},
    http = stubHttp(),
  ) => {
    const configService = stubConfig({
      ENABLE_REVOCATION_CHECK: 'false',
      DOWNLOAD_ROOT_CERTIFICATES: 'false',
      ...config,
    });
    const checker = new CertificateRevocationCheckerService(
      configService,
      new OcspValidatorService(configService, http.service),
      new CrlValidatorService(
        configService,
        http.service,
        new CrlCacheService(configService),
      ),
    );
    return new PdfDigitalSignatureService(
      configService,
      checker,
      new CertificateChainExtractorService(configService, http.service),
      stubI18n(),
    );
  };

  const extractor = new PdfSignatureExtractorService();
  const signer = createSigner();
  let pdf: Buffer;

  beforeAll(async () => {
    pdf = await createPdf(2);
  });

  describe('signature reason and location follow the locale', () => {
    it('writes them in English, with an English fallback signer name', async () => {
      const result = await buildService().signPdf(
        pdf,
        {
          certificateBuffer: signer.p12,
          password: signer.password,
        },
        'en',
      );

      const [extracted] = await extractor.extractSignatures(result.signedPdf);
      expect(extracted).toMatchObject({
        signerName: 'User',
        signatureContactInfo: 'User',
        signatureReason: 'Document digitally signed by the platform',
        signatureLocation: 'Brazil',
      });
    });
  });

  describe('signing with a user certificate', () => {
    let result: Awaited<ReturnType<PdfDigitalSignatureService['signPdf']>>;

    beforeAll(async () => {
      result = await buildService().signPdf(pdf, {
        certificateBuffer: signer.p12,
        password: signer.password,
        signerName: 'Fulano de Tal',
        signerEmail: 'fulano@example.com',
      });
    });

    it('produces a PDF whose signature verifies and covers the whole file', () => {
      const [signature, ...others] = verifyPdfSignatures(result.signedPdf);

      expect(others).toHaveLength(0);
      expect(signature).toEqual({
        digestMatches: true,
        signatureValid: true,
        coversWholeFile: true,
        signerCommonName: signer.leaf.cert.subject.getField('CN').value,
        certificateCount: 2, // signer + issuing CA from the P12
      });
    });

    it('keeps the original pages', async () => {
      const doc = await PDFDocument.load(result.signedPdf);
      expect(doc.getPageCount()).toBe(2);
    });

    it('can be read back by the extractor with signer and certificate details', async () => {
      const [extracted] = await extractor.extractSignatures(result.signedPdf);

      expect(extracted).toMatchObject({
        signerName: 'Fulano de Tal',
        signatureContactInfo: 'fulano@example.com',
        signatureReason: 'Documento assinado digitalmente pela plataforma',
        signatureLocation: 'Brasil/Brazil',
        certificateIssuer: 'AC Teste Doc Era',
        certificateSerialNumber: signer.leaf.cert.serialNumber,
        certificateValidTo: signer.leaf.cert.validity.notAfter,
        metadata: expect.objectContaining({
          subFilter: 'ETSI.CAdES.detached',
          filter: 'Adobe.PPKLite',
        }),
        extractionError: null,
      });
      expect(
        Math.abs(extracted.signingTime!.getTime() - Date.now()),
      ).toBeLessThan(5 * 60 * 1000);
    });

    it('returns the chain (signer + CA) and the basic ICP-Brasil policy', () => {
      expect(result.certificateChain.endEntityCert).toEqual(signer.leaf.der);
      expect(result.certificateChain.intermediateCerts).toEqual([
        signer.ca.der,
      ]);
      expect(result.certificateChain.rootCert).toBeUndefined();
      expect(result.signaturePolicy.type).toBe(SignaturePolicyType.PA_AD_RB);
      expect(result.revocationStatus.isRevoked).toBe(false);
      expect(result.signatureFieldName).toMatch(/^Signature_\d+_/);
    });

    it('detects a change to the signed bytes', () => {
      const tampered = Buffer.from(result.signedPdf);
      // Change the page width 595 -> 596: same length, still a valid PDF.
      const offset = indexOfText(tampered, '595');
      expect(offset).toBeGreaterThan(0);
      tampered[offset + 2] = '6'.charCodeAt(0);

      const [signature] = verifyPdfSignatures(tampered);
      expect(signature.digestMatches).toBe(false);
    });

    it('detects content appended after signing', () => {
      const appended = Buffer.concat([
        result.signedPdf,
        Buffer.from('\n9999 0 obj\n(conteudo inserido depois)\nendobj\n'),
      ]);

      const [signature] = verifyPdfSignatures(appended);
      expect(signature.digestMatches).toBe(true);
      expect(signature.coversWholeFile).toBe(false);
    });
  });

  it('keeps every earlier signature valid when a second signer signs (user + platform)', async () => {
    const platform = createSigner({ commonName: 'DOC ERA PLATAFORMA' });
    const service = buildService({
      PDF_SIGNATURE_CERTIFICATE_BASE64: platform.p12.toString('base64'),
      PDF_SIGNATURE_CERTIFICATE_PASSWORD: platform.password,
      PLATFORM_NAME: 'Doc Era',
    });

    const userSigned = await service.signPdf(pdf, {
      certificateBuffer: signer.p12,
      password: signer.password,
      signerName: 'Fulano de Tal',
    });
    const platformSigned = await service.signPdf(userSigned.signedPdf);
    const { signedPdf } = platformSigned;

    // Each pass returns the /Contents of the signature it added (VRI key).
    expect(signatureContentsOf(signedPdf)).toEqual([
      userSigned.signatureContents,
      platformSigned.signatureContents,
    ]);

    const signatures = verifyPdfSignatures(signedPdf);
    expect(signatures).toHaveLength(2);
    expect(signatures.every((s) => s.digestMatches && s.signatureValid)).toBe(
      true,
    );
    expect(signatures.map((s) => s.signerCommonName)).toEqual([
      'FULANO DE TAL:12345678901',
      'DOC ERA PLATAFORMA',
    ]);
    // Only the last signature covers the final file (incremental updates).
    expect(signatures.map((s) => s.coversWholeFile)).toEqual([false, true]);

    const extracted = await extractor.extractSignatures(signedPdf);
    expect(extracted.map((s) => s.signerName)).toEqual([
      'Fulano de Tal',
      'Doc Era',
    ]);
  });

  it('writes a readable signature dictionary for accented names and a platform name with spaces', async () => {
    const { signedPdf } = await buildService({
      PLATFORM_NAME: 'Doc Era (Homologação)',
    }).signPdf(pdf, {
      certificateBuffer: signer.p12,
      password: signer.password,
      signerName: 'José da Conceição',
      signerEmail: 'jose@exemplo.com.br',
    });

    const [extracted] = await extractor.extractSignatures(signedPdf);
    expect(extracted.signerName).toBe('Jose da Conceicao');
    expect(extracted.signatureContactInfo).toBe('jose@exemplo.com.br');
    expect(verifyPdfSignatures(signedPdf)[0].signatureValid).toBe(true);
  });

  describe('platform certificate', () => {
    it('loads it from PDF_SIGNATURE_CERTIFICATE_PATH', async () => {
      const platform = createSigner({ commonName: 'PLATAFORMA ARQUIVO' });
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'docera-cert-'));
      const certPath = path.join(dir, 'platform.p12');
      fs.writeFileSync(certPath, platform.p12);

      try {
        const { signedPdf } = await buildService({
          PDF_SIGNATURE_CERTIFICATE_PATH: certPath,
          PDF_SIGNATURE_CERTIFICATE_PASSWORD: platform.password,
        }).signPdf(pdf);

        const [signature] = verifyPdfSignatures(signedPdf);
        expect(signature.signatureValid).toBe(true);
        expect(signature.signerCommonName).toBe('PLATAFORMA ARQUIVO');
      } finally {
        fs.rmSync(dir, { recursive: true, force: true });
      }
    });

    it('fails clearly when no certificate is configured', async () => {
      await expect(buildService().signPdf(pdf)).rejects.toThrow(
        'PDF digital signature certificate not configured',
      );
    });

    it('fails clearly when the password is not configured', async () => {
      await expect(
        buildService({
          PDF_SIGNATURE_CERTIFICATE_BASE64: signer.p12.toString('base64'),
        }).signPdf(pdf),
      ).rejects.toThrow('PDF_SIGNATURE_CERTIFICATE_PASSWORD not configured');
    });

    it('fails when the configured file does not exist', async () => {
      await expect(
        buildService({
          PDF_SIGNATURE_CERTIFICATE_PATH: '/nonexistent/platform.p12',
          PDF_SIGNATURE_CERTIFICATE_PASSWORD: 'x',
        }).signPdf(pdf),
      ).rejects.toThrow('Certificate file not found');
    });
  });

  it('rejects a wrong certificate password without producing a signature', async () => {
    await expect(
      buildService().signPdf(pdf, {
        certificateBuffer: signer.p12,
        password: 'senha-errada',
      }),
    ).rejects.toThrow(/Invalid password/i);
  });

  describe('with revocation checking enabled', () => {
    const revocationConfig = {
      ENABLE_REVOCATION_CHECK: 'true',
      ENABLE_OCSP_CHECK: 'false',
      ENABLE_CRL_CHECK: 'true',
      BLOCK_ON_REVOCATION_CHECK_FAILURE: 'true',
      REVOCATION_CHECK_MAX_RETRIES: 1,
    };
    const crlSigner = createSigner({ crlUrl: CRL_URL });

    it('signs when the CRL does not list the certificate', async () => {
      const http = stubHttp({ get: () => buildCrl(crlSigner.ca) });

      const result = await buildService(revocationConfig, http).signPdf(pdf, {
        certificateBuffer: crlSigner.p12,
        password: crlSigner.password,
      });

      expect(http.get).toHaveBeenCalledWith(CRL_URL, expect.anything());
      expect(result.revocationStatus).toMatchObject({
        isRevoked: false,
        method: 'crl',
        crlUrl: CRL_URL,
      });
      expect(verifyPdfSignatures(result.signedPdf)[0].signatureValid).toBe(
        true,
      );
    });

    it('refuses to sign with a revoked certificate', async () => {
      const http = stubHttp({
        get: () =>
          buildCrl(crlSigner.ca, {
            revoked: [
              {
                serial: crlSigner.leaf.cert.serialNumber,
                date: new Date('2026-01-10T12:00:00Z'),
              },
            ],
          }),
      });

      const promise = buildService(revocationConfig, http).signPdf(pdf, {
        certificateBuffer: crlSigner.p12,
        password: crlSigner.password,
      });

      await expect(promise).rejects.toThrow(BadRequestException);
      await expect(promise).rejects.toThrow(
        'Certificado revogado em 2026-01-10T12:00:00.000Z',
      );
    });

    it('refuses to sign when revocation cannot be verified and blocking is on', async () => {
      const http = stubHttp({ get: (url) => networkError(url) });

      await expect(
        buildService(revocationConfig, http).signPdf(pdf, {
          certificateBuffer: crlSigner.p12,
          password: crlSigner.password,
        }),
      ).rejects.toThrow('Unable to verify certificate revocation status');
    });
  });
});
