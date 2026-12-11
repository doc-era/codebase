import { createCanvas } from 'canvas';
import { PDFDict, PDFDocument, PDFName } from 'pdf-lib';
import type { Locale } from '@doc-era/i18n';
import {
  createPdf,
  extractPageTexts,
  stubI18n,
} from '../../../../../../tests/fixtures/signing';
import { SignatureAuthMethod } from '../../../../../database/models/signature.model';
import { EmailPasswordSignatureProvider } from './email-password-signature-provider.service';
import { PdfSignatureRendererService } from './pdf-signature-renderer.service';
import { SignatureInfo } from './signature-provider.interface';

/**
 * The renderer draws the visible stamps and the validation page that
 * customers see. Output is checked by re-opening the PDF and reading the
 * text that was drawn on each page.
 */
describe('PdfSignatureRendererService', () => {
  const i18n = stubI18n();
  const renderer = new PdfSignatureRendererService(i18n);
  const provider = new EmailPasswordSignatureProvider(i18n);
  const HASH = 'a'.repeat(64);

  const signature = (
    overrides: Partial<SignatureInfo> = {},
  ): SignatureInfo => ({
    name: 'Maria Silva',
    email: 'maria@example.com',
    signedAt: new Date('2026-03-10T15:30:00Z'),
    authenticationMethod: SignatureAuthMethod.EMAIL_PASSWORD,
    ...overrides,
  });

  const render = (
    pdf: Buffer,
    signatures: SignatureInfo[],
    format: { locale: Locale; timeZone: string } = {
      locale: 'pt-BR',
      timeZone: 'America/Sao_Paulo',
    },
  ) =>
    renderer.addSignaturesToPdf(pdf, {
      ...format,
      signatures,
      provider,
      documentHash: HASH,
      signatureRequestCreatedAt: new Date('2026-03-09T12:00:00Z'),
      frontendUrl: 'https://app.docera.com.br',
    });

  /** Text of the whole page, without the line breaks introduced by wrapping. */
  const flat = (text: string) => text.replace(/\n/g, ' ');

  it('stamps a 1-page PDF and appends a validation page', async () => {
    const out = await render(await createPdf(1), [
      signature({
        position: { page: 1, x: 50, y: 50, width: 200, height: 80 },
      }),
    ]);

    const pages = await extractPageTexts(out);
    expect(pages).toHaveLength(2);
    expect(pages[0]).toContain('Assinado por: Maria Silva');
    expect(pages[0]).toContain('Data/Hora: 10/03/2026, 12:30:00'); // São Paulo time
    expect(pages[1]).toContain('Documento Assinado Digitalmente');
    expect(pages[1]).toContain(
      'Para validar este documento, acesse: https://app.docera.com.br/validate',
    );
    expect(pages[1]).toContain(HASH);
    expect(pages[1]).toContain('Total de Assinantes: 1');
  });

  it('stamps the requested page of a multi-page PDF only', async () => {
    const out = await render(await createPdf(3), [
      signature({
        position: { page: 2, x: 300, y: 100, width: 200, height: 80 },
      }),
    ]);

    const pages = await extractPageTexts(out);
    expect(pages).toHaveLength(4);
    expect(pages[0]).not.toContain('Assinado por');
    expect(pages[1]).toContain('Assinado por: Maria Silva');
    expect(pages[2]).not.toContain('Assinado por');
  });

  it('accepts positions stored as strings (DECIMAL columns)', async () => {
    const out = await render(await createPdf(1), [
      signature({
        position: {
          page: '1',
          x: '50',
          y: '60',
          width: '180',
          height: '70',
        } as any,
      }),
    ]);

    const [firstPage] = await extractPageTexts(out);
    expect(firstPage).toContain('Assinado por: Maria Silva');
  });

  it('skips a stamp whose page does not exist but still lists the signer', async () => {
    const out = await render(await createPdf(1), [
      signature({
        position: { page: 5, x: 50, y: 50, width: 200, height: 80 },
      }),
    ]);

    const pages = await extractPageTexts(out);
    expect(pages).toHaveLength(2);
    expect(pages[0]).not.toContain('Assinado por');
    expect(pages[1]).toContain('Nome: Maria Silva');
  });

  it('lists every signer, in signing order on the timeline, across extra pages when needed', async () => {
    const signers = Array.from({ length: 8 }, (_, i) =>
      signature({
        name: `Signatário ${i + 1}`,
        email: `signatario${i + 1}@example.com`,
        // Out of order on purpose: the timeline must sort by date.
        signedAt: new Date(Date.UTC(2026, 2, 20 - i, 12)),
        position: {
          page: 1,
          x: 20 + (i % 2) * 280,
          y: 40 + i * 60,
          width: 250,
          height: 55,
        },
      }),
    );

    const out = await render(await createPdf(1), signers);

    const pages = await extractPageTexts(out);
    expect(pages.length).toBeGreaterThan(2); // validation section spills over
    const validation = pages.slice(1).join('\n');
    expect(validation).toContain('Total de Assinantes: 8');
    for (let i = 1; i <= 8; i++) {
      expect(validation).toContain(`Assinante ${i}`);
      expect(validation).toContain(`Nome: Signatário ${i}`);
    }
    const timeline = validation.slice(
      validation.indexOf('Histórico de Assinatura'),
    );
    const order = [8, 1].map((n) => timeline.indexOf(`Signatário ${n} (`));
    expect(order[0]).toBeGreaterThan(-1);
    expect(order[0]).toBeLessThan(order[1]); // oldest first
  });

  it('keeps pt-BR accents, labels and formats the CPF', async () => {
    const out = await render(await createPdf(1), [
      signature({
        name: 'José Conceição Araújo',
        additionalInfo: { label: 'Testemunha', cpf: '12345678901' },
        position: { page: 1, x: 50, y: 50, width: 220, height: 80 },
      }),
    ]);

    const pages = await extractPageTexts(out);
    expect(flat(pages[0])).toContain(
      'Assinado por: José Conceição Araújo (Testemunha)',
    );
    expect(pages[1]).toContain('Nome: José Conceição Araújo (Testemunha)');
    expect(pages[1]).toContain('CPF: 123.456.789-01');
  });

  it('prints "<representative> em nome de <company>" for a company client', async () => {
    const out = await render(await createPdf(1), [
      signature({
        name: 'Rita Representante',
        authenticationMethod: SignatureAuthMethod.PORTAL_SESSION,
        additionalInfo: {
          cpf: '39053344705',
          representation: {
            representativeName: 'Rita Representante',
            onBehalfOf: 'Empresa Exemplo Ltda',
          },
        },
      }),
    ]);

    const pages = await extractPageTexts(out);
    expect(flat(pages[1])).toContain(
      'Rita Representante em nome de Empresa Exemplo Ltda',
    );
    expect(pages[1]).toContain('CPF: 390.533.447-05');
    expect(pages[1]).toContain('Sessão do portal do cliente');
  });

  it('prints "Em nome de <company>" when no representative name was recorded', async () => {
    const out = await render(await createPdf(1), [
      signature({
        authenticationMethod: SignatureAuthMethod.PORTAL_SESSION,
        additionalInfo: {
          cpf: '39053344705',
          representation: {
            representativeName: '',
            onBehalfOf: 'Empresa Exemplo Ltda',
          },
        },
      }),
    ]);

    const page = flat((await extractPageTexts(out))[1]);
    expect(page).toContain('Representação: Em nome de Empresa Exemplo Ltda');
    expect(page).not.toContain(' em nome de ');
  });

  it('prints the portal account email under the signer email for a portal signature', async () => {
    const out = await render(await createPdf(1), [
      signature({
        email: 'digitado.pelo.escritorio@example.com',
        authenticationMethod: SignatureAuthMethod.PORTAL_SESSION,
        additionalInfo: {
          cpf: '39053344705',
          portalAccountEmail: 'conta.real@example.com',
        },
      }),
    ]);

    const page = (await extractPageTexts(out))[1];
    expect(page).toContain('Email: digitado.pelo.escritorio@example.com');
    expect(page).toContain('Conta do portal: conta.real@example.com');
    expect(page.indexOf('Conta do portal')).toBeGreaterThan(
      page.indexOf('Email: digitado'),
    );
  });

  it('prints no portal account line outside the portal', async () => {
    const out = await render(await createPdf(1), [
      signature({ additionalInfo: { cpf: '12345678901' } }),
    ]);
    expect((await extractPageTexts(out))[1]).not.toContain('Conta do portal');
  });

  it('prints no representation line for a person', async () => {
    const out = await render(await createPdf(1), [
      signature({ additionalInfo: { cpf: '12345678901' } }),
    ]);
    expect((await extractPageTexts(out))[1]).not.toContain('em nome de');
  });

  it('wraps a very long name inside a narrow stamp instead of overflowing', async () => {
    const longName =
      'Maria Aparecida dos Santos Albuquerque de Vasconcelos Cavalcanti Pereira';
    const out = await render(await createPdf(1), [
      signature({
        name: longName,
        position: { page: 1, x: 50, y: 50, width: 120, height: 90 },
      }),
    ]);

    const [firstPage] = await extractPageTexts(out);
    const lines = firstPage.split('\n');
    expect(lines.length).toBeGreaterThan(3);
    expect(flat(firstPage)).toContain('Albuquerque');
  });

  it.each([
    ['Polish', 'Łukasz Żółć', 'Lukasz Zólc'],
    ['Vietnamese', 'Nguyễn Văn An', 'Nguyen Van An'],
    ['emoji', 'Zoë 😀', 'Zoë ?'],
    ['tab', 'Ana\tMaria', 'Ana Maria'],
    ['newline', 'Ana\nMaria', 'Ana Maria'],
    ['Greek', 'Ελένη', '?????'],
  ])(
    'does not fail on names the standard font cannot encode (%s)',
    async (_case, name, expected) => {
      const out = await render(await createPdf(1), [
        signature({
          name,
          additionalInfo: { label: 'Parte ✓' },
          position: { page: 1, x: 50, y: 50, width: 300, height: 80 },
        }),
      ]);

      const pages = await extractPageTexts(out);
      expect(pages[0]).toContain(`Assinado por: ${expected} (Parte ?)`);
      expect(pages[1]).toContain(`Nome: ${expected} (Parte ?)`);
    },
  );

  describe('signature images', () => {
    const png = () => {
      const canvas = createCanvas(300, 100);
      const ctx = canvas.getContext('2d');
      ctx.fillRect(10, 40, 280, 20);
      return canvas.toBuffer('image/png');
    };

    const imageCount = async (pdf: Buffer, pageIndex: number) => {
      const doc = await PDFDocument.load(pdf);
      const resources = doc.getPage(pageIndex).node.Resources();
      const xObjects = resources?.lookupMaybe(PDFName.of('XObject'), PDFDict);
      return xObjects?.keys().length ?? 0;
    };

    it('draws the image in the stamp and on the validation page', async () => {
      const out = await render(await createPdf(1), [
        signature({
          signatureImageBuffer: png(),
          position: { page: 1, x: 50, y: 50, width: 200, height: 100 },
        }),
      ]);

      expect(await imageCount(out, 0)).toBe(1);
      expect(await imageCount(out, 1)).toBe(1);
      const [firstPage] = await extractPageTexts(out);
      expect(firstPage).toContain('Assinado por: Maria Silva');
    });

    it('falls back to the text stamp when the image is not a valid PNG', async () => {
      const out = await render(await createPdf(1), [
        signature({
          signatureImageBuffer: Buffer.from('not a png'),
          position: { page: 1, x: 50, y: 50, width: 200, height: 80 },
        }),
      ]);

      const [firstPage] = await extractPageTexts(out);
      expect(await imageCount(out, 0)).toBe(0);
      expect(firstPage).toContain('Autenticação: Email e Senha');
    });
  });

  describe('in English, in the organization time zone', () => {
    const en = { locale: 'en' as const, timeZone: 'America/New_York' };

    it('draws the stamp and the validation page in English with New York times', async () => {
      const out = await render(
        await createPdf(1),
        [
          signature({
            additionalInfo: { cpf: '12345678901' },
            position: { page: 1, x: 50, y: 50, width: 220, height: 80 },
          }),
        ],
        en,
      );

      const [stamp, validation] = (await extractPageTexts(out)).map(flat);
      expect(stamp).toContain('Signed by: Maria Silva');
      // 15:30 UTC on 2026-03-10 is 11:30 EDT.
      expect(stamp).toContain('Date/Time: 03/10/2026, 11:30:00 AM');
      expect(stamp).toContain('Authentication: Email and password');
      expect(validation).toContain('Digitally Signed Document');
      expect(validation).toContain(
        'To validate this document, go to: https://app.docera.com.br/validate',
      );
      expect(validation).toContain('Created on: 03/09/2026, 08:00:00 AM');
      expect(validation).toContain('Total signers: 1');
      expect(validation).toContain('Signer 1');
      expect(validation).toContain('Name: Maria Silva');
      expect(validation).toContain('Signed on: 03/10/2026, 11:30:00 AM');
      expect(validation).toContain('Signing History');
      expect(validation).toContain('Signature request created');
      expect(validation).toContain(
        'Maria Silva (maria@example.com) signed the document',
      );
      expect(validation).toContain(
        'This document was digitally signed and is legally valid.',
      );
      expect(validation).not.toContain('Assinante');
      expect(validation).not.toContain('Assinado');
    });

    it('translates the placeholders, representation and biometric block', async () => {
      const out = await render(
        await createPdf(1),
        [
          signature({
            authenticationMethod: SignatureAuthMethod.PORTAL_SESSION,
            additionalInfo: {
              representation: {
                representativeName: 'Rita Representante',
                onBehalfOf: 'Acme Ltd',
              },
              biometricVerification: {
                verificationStatus: 'completed',
                similarityScore: 98.5,
                confidenceScore: 99,
                createdAt: new Date('2026-03-10T15:00:00Z'),
                ipAddress: null,
              },
            },
          }),
        ],
        en,
      );

      const validation = flat((await extractPageTexts(out))[1]);
      expect(validation).toContain('CPF: Not provided');
      expect(validation).toContain('IP: Not available');
      expect(validation).toContain(
        'Representation: Rita Representante on behalf of Acme Ltd',
      );
      expect(validation).toContain(
        'Authentication method: Client portal session',
      );
      expect(validation).toContain('Biometric verification: Approved');
      expect(validation).toContain('Similarity score: 98.50%');
      expect(validation).toContain('Confidence: 99.00%');
      expect(validation).toContain('Verified on: 03/10/2026, 11:00:00 AM');
    });
  });

  describe('in Portuguese', () => {
    it('keeps the labels and the Sao Paulo time of today', async () => {
      const out = await render(await createPdf(1), [
        signature({
          additionalInfo: {
            biometricVerification: {
              verificationStatus: 'completed',
              similarityScore: 98.5,
              confidenceScore: 99,
              createdAt: new Date('2026-03-10T15:00:00Z'),
              ipAddress: '203.0.113.7',
            },
          },
          position: { page: 1, x: 50, y: 50, width: 220, height: 80 },
        }),
      ]);

      const [stamp, validation] = (await extractPageTexts(out)).map(flat);
      expect(stamp).toContain('Assinado por: Maria Silva');
      expect(stamp).toContain('Data/Hora: 10/03/2026, 12:30:00');
      expect(validation).toContain('Informações da Solicitação');
      expect(validation).toContain('Data de Criação: 09/03/2026, 09:00:00');
      expect(validation).toContain('CPF: Não informado');
      expect(validation).toContain('IP: 203.0.113.7');
      expect(validation).toContain('Método de Autenticação: Email e Senha');
      expect(validation).toContain('Data/Hora da Assinatura: 10/03/2026');
      expect(validation).toContain('Verificação Biométrica: Aprovada');
      expect(validation).toContain('Score de Similaridade: 98.50%');
      expect(validation).toContain('Data da Verificação: 10/03/2026, 12:00:00');
      expect(validation).toContain(
        'Maria Silva (maria@example.com) assinou o documento',
      );
    });

    it('prints an unknown biometric status as it is', async () => {
      const out = await render(await createPdf(1), [
        signature({
          additionalInfo: {
            biometricVerification: {
              verificationStatus: 'weird',
              similarityScore: null,
              confidenceScore: null,
              createdAt: new Date('2026-03-10T15:00:00Z'),
            },
          },
        }),
      ]);
      expect(flat((await extractPageTexts(out))[1])).toContain(
        'Verificação Biométrica: weird',
      );
    });
  });

  it('produces a PDF that can be signed afterwards (no object streams)', async () => {
    const out = await render(await createPdf(1), [signature()]);

    expect(out.toString('latin1')).not.toContain('/ObjStm');
    expect((await PDFDocument.load(out)).getPageCount()).toBe(2);
  });
});
