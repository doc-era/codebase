import { createHash } from 'node:crypto';
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFRawStream,
  PDFRef,
  PDFString,
} from 'pdf-lib';
import {
  buildCrl,
  createCa,
  createPdf,
  createSigner,
  signatureContentsOf,
  stubConfig,
  stubHttp,
  stubI18n,
  verifyPdfSignatures,
} from '../../../../../../tests/fixtures/signing';
import { LTVData } from '../types/revocation.types';
import { CertificateChainExtractorService } from './certificate-chain-extractor.service';
import { CertificateRevocationCheckerService } from './certificate-revocation-checker.service';
import { CrlCacheService } from './crl-cache.service';
import { CrlValidatorService } from './crl-validator.service';
import { OcspValidatorService } from './ocsp-validator.service';
import { PadesLtvService } from './pades-ltv.service';
import { PdfDigitalSignatureService } from './pdf-digital-signature.service';
import { PdfSignatureExtractorService } from './pdf-signature-extractor.service';

/**
 * LTV is appended as an incremental update after the last signature, so the
 * one thing it must never do is invalidate the signatures already there.
 */
describe('PadesLtvService', () => {
  const CRL_URL = 'http://crl.ac-teste.example/ac.crl';
  const ltv = new PadesLtvService();

  // Two signers issued by the same CA: the CA must be stored only once.
  const ca = createCa();
  const user = createSigner({ issuer: ca, crlUrl: CRL_URL });
  const platform = createSigner({
    issuer: ca,
    commonName: 'PLATAFORMA',
    crlUrl: CRL_URL,
  });
  const crl = buildCrl(ca);

  let signedPdf: Buffer;
  let ltvData: LTVData[];

  beforeAll(async () => {
    const config = stubConfig({
      ENABLE_REVOCATION_CHECK: 'true',
      ENABLE_OCSP_CHECK: 'false',
      CRL_CACHE_ENABLED: 'false',
      REVOCATION_CHECK_MAX_RETRIES: 1,
      DOWNLOAD_ROOT_CERTIFICATES: 'false',
      PDF_SIGNATURE_CERTIFICATE_BASE64: platform.p12.toString('base64'),
      PDF_SIGNATURE_CERTIFICATE_PASSWORD: platform.password,
    });
    const http = stubHttp({ get: () => crl });
    const service = new PdfDigitalSignatureService(
      config,
      new CertificateRevocationCheckerService(
        config,
        new OcspValidatorService(config, http.service),
        new CrlValidatorService(
          config,
          http.service,
          new CrlCacheService(config),
        ),
      ),
      new CertificateChainExtractorService(config, http.service),
      stubI18n(),
    );

    const first = await service.signPdf(await createPdf(), {
      certificateBuffer: user.p12,
      password: user.password,
      signerName: 'Fulano',
    });
    const second = await service.signPdf(first.signedPdf);
    signedPdf = second.signedPdf;
    ltvData = [first, second].map((r) => ({
      certificateChain: r.certificateChain,
      revocationStatus: r.revocationStatus,
      signatureFieldName: r.signatureFieldName,
      signatureContents: r.signatureContents,
    }));
  });

  const readDss = async (pdf: Buffer) => {
    const doc = await PDFDocument.load(pdf);
    const dss = doc.catalog.lookup(PDFName.of('DSS'), PDFDict);
    const streams = (key: string) =>
      dss
        .lookup(PDFName.of(key), PDFArray)
        .asArray()
        .map((ref) =>
          Buffer.from((doc.context.lookup(ref) as PDFRawStream).contents),
        );
    return { doc, dss, streams };
  };

  it('keeps the signed bytes intact and every signature valid', async () => {
    const withLtv = await ltv.addLtvToPdf(signedPdf, ltvData);

    expect(withLtv.subarray(0, signedPdf.length).equals(signedPdf)).toBe(true);
    expect(withLtv.length).toBeGreaterThan(signedPdf.length);

    const signatures = verifyPdfSignatures(withLtv);
    expect(signatures).toHaveLength(2);
    expect(signatures.every((s) => s.digestMatches && s.signatureValid)).toBe(
      true,
    );
  });

  it('stores each certificate and CRL once in the DSS', async () => {
    const { streams } = await readDss(
      await ltv.addLtvToPdf(signedPdf, ltvData),
    );

    const certs = streams('Certs');
    expect(certs).toHaveLength(3); // user + platform + shared CA
    expect(certs).toEqual(
      expect.arrayContaining([user.leaf.der, platform.leaf.der, ca.der]),
    );
    expect(streams('CRLs')).toEqual([crl]);
  });

  it('keys each VRI entry by the SHA-1 of the signature /Contents (ETSI EN 319 142-1)', async () => {
    const { dss } = await readDss(await ltv.addLtvToPdf(signedPdf, ltvData));
    const vri = dss.lookup(PDFName.of('VRI'), PDFDict);

    const expectedKeys = signatureContentsOf(signedPdf).map((contents) =>
      createHash('sha1').update(contents).digest('hex').toUpperCase(),
    );
    expect(expectedKeys).toHaveLength(2);
    expect(
      vri
        .keys()
        .map((key) => key.decodeText())
        .sort(),
    ).toEqual([...expectedKeys].sort());
  });

  it('points each VRI entry at the DSS streams of its own certificates and CRL', async () => {
    const { doc, dss } = await readDss(
      await ltv.addLtvToPdf(signedPdf, ltvData),
    );
    const vri = dss.lookup(PDFName.of('VRI'), PDFDict);
    const dssRefs = (key: string) =>
      dss.lookup(PDFName.of(key), PDFArray).asArray() as PDFRef[];
    const bytes = (ref: PDFRef) =>
      Buffer.from((doc.context.lookup(ref) as PDFRawStream).contents);

    const [userContents, platformContents] = signatureContentsOf(signedPdf);
    const entryFor = (contents: Buffer) =>
      vri.lookup(
        PDFName.of(
          createHash('sha1').update(contents).digest('hex').toUpperCase(),
        ),
        PDFDict,
      );

    for (const [contents, leaf] of [
      [userContents, user.leaf],
      [platformContents, platform.leaf],
    ] as const) {
      const entry = entryFor(contents);
      const certRefs = entry.lookup(PDFName.of('Cert'), PDFArray).asArray();
      // References (not indices) to the very objects in DSS /Certs.
      expect(certRefs.every((ref) => ref instanceof PDFRef)).toBe(true);
      expect(
        certRefs.every((ref) => dssRefs('Certs').includes(ref as PDFRef)),
      ).toBe(true);
      expect(certRefs.map((ref) => bytes(ref as PDFRef))).toEqual([
        leaf.der,
        ca.der,
      ]);

      const crlRefs = entry.lookup(PDFName.of('CRL'), PDFArray).asArray();
      expect(crlRefs).toEqual(dssRefs('CRLs'));
      expect(bytes(crlRefs[0] as PDFRef)).toEqual(crl);

      expect(entry.lookup(PDFName.of('TU'), PDFString).asString()).toMatch(
        /^D:\d{14}Z$/,
      );
    }
  });

  it('skips the VRI entry of a signature without /Contents but keeps the DSS', async () => {
    const { dss, streams } = await readDss(
      await ltv.addLtvToPdf(signedPdf, [
        { ...ltvData[0], signatureContents: undefined },
        ltvData[1],
      ]),
    );

    expect(dss.lookup(PDFName.of('VRI'), PDFDict).keys()).toHaveLength(1);
    expect(streams('Certs')).toHaveLength(3);
  });

  it('keeps the signature fields readable after the update', async () => {
    const withLtv = await ltv.addLtvToPdf(signedPdf, ltvData);

    const signatures =
      await new PdfSignatureExtractorService().extractSignatures(withLtv);
    expect(signatures.map((s) => s.signerName)).toEqual(['Fulano', 'Doc Era']);
  });

  it('stores OCSP responses under /OCSPs', async () => {
    const ocspResponse = Buffer.from('resposta-ocsp');
    const [first] = ltvData;
    const { streams } = await readDss(
      await ltv.addLtvToPdf(signedPdf, [
        {
          ...first,
          revocationStatus: {
            ...first.revocationStatus,
            method: 'ocsp',
            rawData: ocspResponse,
          },
        },
      ]),
    );

    expect(streams('OCSPs')).toEqual([ocspResponse]);
  });

  it('updates an existing DSS on a second pass', async () => {
    const once = await ltv.addLtvToPdf(signedPdf, ltvData.slice(0, 1));
    const twice = await ltv.addLtvToPdf(once, ltvData);

    const { streams } = await readDss(twice);
    expect(streams('Certs')).toHaveLength(3);
    expect(
      verifyPdfSignatures(twice).every(
        (s) => s.digestMatches && s.signatureValid,
      ),
    ).toBe(true);
  });

  it('rejects input that is not a PDF', async () => {
    await expect(
      ltv.addLtvToPdf(Buffer.from('nope'), ltvData),
    ).rejects.toThrow();
  });
});
