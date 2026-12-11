import { PDFDocument, PDFHexString, PDFName, PDFString } from 'pdf-lib';
import {
  createPdf,
  createSigner,
  stubConfig,
  stubHttp,
  stubI18n,
} from '../../../../../../tests/fixtures/signing';
import { CertificateChainExtractorService } from './certificate-chain-extractor.service';
import { CertificateRevocationCheckerService } from './certificate-revocation-checker.service';
import { CrlCacheService } from './crl-cache.service';
import { CrlValidatorService } from './crl-validator.service';
import { OcspValidatorService } from './ocsp-validator.service';
import { PdfDigitalSignatureService } from './pdf-digital-signature.service';
import { PdfSignatureExtractorService } from './pdf-signature-extractor.service';

/**
 * The extractor runs on every uploaded PDF to list signatures that already
 * exist in it. It must read real signatures and never break an upload.
 */
describe('PdfSignatureExtractorService', () => {
  const extractor = new PdfSignatureExtractorService();

  /** PDF with an AcroForm whose fields are built from raw dictionaries. */
  const pdfWithFields = async (
    fields: Array<Record<string, unknown>>,
  ): Promise<Buffer> => {
    const doc = await PDFDocument.create();
    doc.addPage();
    const refs = fields.map((field) =>
      doc.context.register(doc.context.obj(field as any)),
    );
    doc.catalog.set(
      PDFName.of('AcroForm'),
      doc.context.obj({ Fields: refs, SigFlags: 3 }),
    );
    return Buffer.from(await doc.save({ useObjectStreams: false }));
  };

  const signatureField = (name: string, value: Record<string, unknown>) => ({
    FT: 'Sig',
    T: PDFString.of(name),
    V: { Type: 'Sig', Filter: 'Adobe.PPKLite', ...value },
  });

  it('returns no signatures for an unsigned PDF', async () => {
    await expect(
      extractor.extractSignatures(await createPdf()),
    ).resolves.toEqual([]);
  });

  it('never throws on a file that is not a PDF (uploads must not break)', async () => {
    await expect(
      extractor.extractSignatures(Buffer.from('definitivamente não é um PDF')),
    ).resolves.toEqual([]);
  });

  it('reads signer, organization, issuer, serial and validity from a real signature', async () => {
    const signer = createSigner({
      commonName: 'MARIA SOUZA:98765432100',
      organization: 'Empresa Exemplo LTDA',
    });
    const config = stubConfig({
      ENABLE_REVOCATION_CHECK: 'false',
      DOWNLOAD_ROOT_CERTIFICATES: 'false',
    });
    const http = stubHttp();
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
    const { signedPdf } = await service.signPdf(await createPdf(), {
      certificateBuffer: signer.p12,
      password: signer.password,
      signerName: 'Maria Souza',
    });

    const [signature] = await extractor.extractSignatures(signedPdf);

    expect(signature).toMatchObject({
      signerName: 'Maria Souza',
      signerOrganization: 'Empresa Exemplo LTDA',
      certificateIssuer: 'AC Teste Doc Era',
      certificateSerialNumber: signer.leaf.cert.serialNumber,
      certificateValidFrom: signer.leaf.cert.validity.notBefore,
      certificateValidTo: signer.leaf.cert.validity.notAfter,
      signatureFieldName: 'Signature1',
      extractionError: null,
    });
  });

  it('falls back to the certificate CN when the signature has no /Name', async () => {
    const signer = createSigner({ commonName: 'JOAO PEREIRA:11122233344' });
    const config = stubConfig({
      ENABLE_REVOCATION_CHECK: 'false',
      DOWNLOAD_ROOT_CERTIFICATES: 'false',
    });
    const http = stubHttp();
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
    const { signedPdf } = await service.signPdf(await createPdf(), {
      certificateBuffer: signer.p12,
      password: signer.password,
    });
    // Reuse the real CMS blob in a signature dictionary without /Name.
    const cms = signedPdf
      .toString('latin1')
      .match(/\/Contents\s*<([0-9a-fA-F]+)>/)![1];

    const [signature] = await extractor.extractSignatures(
      await pdfWithFields([
        signatureField('SemNome', { Contents: PDFHexString.of(cms) }),
      ]),
    );

    expect(signature.signerName).toBe('JOAO PEREIRA:11122233344');
    expect(signature.certificateSerialNumber).toBe(
      signer.leaf.cert.serialNumber,
    );
  });

  it('parses the PDF date formats used for the signing time', async () => {
    const pdf = await pdfWithFields([
      signatureField('ComFuso', { M: PDFString.of("D:20230315120000-03'00'") }),
      signatureField('Utc', { M: PDFString.of('D:20230315120000Z') }),
      signatureField('SemFuso', { M: PDFString.of('D:20230315120000') }),
      signatureField('Invalida', { M: PDFString.of('ontem à tarde') }),
    ]);

    const signatures = await extractor.extractSignatures(pdf);

    expect(
      signatures.map((s) => [
        s.signatureFieldName,
        s.signingTime?.toISOString(),
      ]),
    ).toEqual([
      ['ComFuso', '2023-03-15T15:00:00.000Z'],
      ['Utc', '2023-03-15T12:00:00.000Z'],
      ['SemFuso', '2023-03-15T12:00:00.000Z'],
      ['Invalida', undefined],
    ]);
  });

  it('skips unsigned signature placeholders and non-signature fields', async () => {
    const pdf = await pdfWithFields([
      { FT: 'Sig', T: PDFString.of('Vazio') },
      { FT: 'Tx', T: PDFString.of('Nome'), V: PDFString.of('texto') },
      signatureField('Assinada', { Name: PDFString.of('Maria') }),
    ]);

    const signatures = await extractor.extractSignatures(pdf);

    expect(signatures.map((s) => s.signatureFieldName)).toEqual(['Assinada']);
    expect(signatures[0].signerName).toBe('Maria');
  });

  it('still lists a signature whose CMS blob cannot be parsed', async () => {
    const pdf = await pdfWithFields([
      signatureField('Corrompida', {
        Name: PDFString.of('Assinante'),
        Reason: PDFString.of('Aprovação'),
        Contents: PDFHexString.of('deadbeef'),
      }),
    ]);

    const [signature] = await extractor.extractSignatures(pdf);

    expect(signature).toMatchObject({
      signerName: 'Assinante',
      signatureReason: 'Aprovação',
      certificateIssuer: null,
      certificateSerialNumber: null,
      metadata: expect.objectContaining({ hasContents: true }),
    });
  });
});
