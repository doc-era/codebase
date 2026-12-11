import { TestingModule } from '@nestjs/testing';
import { Locale } from '@doc-era/i18n';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../tests/mocks/email.mockModule';
import { SendEmailUseCase } from '../sendEmail.useCase';
import { SignatureInvitationEmailUseCase } from './signatureInvitation.useCase';
import { InternalSignatureInvitationEmailUseCase } from './internalSignatureInvitation.useCase';
import { SignatureReminderEmailUseCase } from './signatureReminder.useCase';
import { SigningAccessCodeEmailUseCase } from './signingAccessCode.useCase';
import { DownloadAccessCodeEmailUseCase } from './downloadAccessCode.useCase';
import { ExternalSignedDocumentReadyEmailUseCase } from './externalSignedDocumentReady.useCase';
import { InternalSignedDocumentReadyEmailUseCase } from './internalSignedDocumentReady.useCase';

const people = {
  signerName: 'Ana <Silva>',
  documentName: 'Contrato & Anexo',
  organizationName: 'Acme',
};

type Case = {
  name: string;
  run: (m: TestingModule, locale?: Locale) => Promise<void>;
  /** Lines in today's pt-BR output (html is compared with tags stripped). */
  pt: string[];
  /** Lines of the English output. */
  en: string[];
  /** Lines that exist only in the html version. */
  htmlOnly?: string[];
};

const invitationData = {
  ...people,
  requesterName: 'Bia',
  message: 'Por favor, assine',
};

const cases: Case[] = [
  {
    name: 'signature invitation',
    run: (m, locale) =>
      m.get(SignatureInvitationEmailUseCase).execute({
        to: 'a@x.test',
        subject: 's',
        locale,
        data: { ...invitationData, signLink: 'https://x.test/sign/t' },
      }),
    pt: [
      'Você tem um novo documento para assinar',
      'Bia solicitou sua assinatura para o documento',
      'Mensagem do solicitante:',
      'Assinar Documento',
      'Processo Seguro de Assinatura:',
      'Confirme sua identidade com CPF e assine',
      'Link alternativo:',
      'Se você não esperava esta solicitação de assinatura',
    ],
    en: [
      'You have a new document to sign',
      'Message from the requester:',
      'Sign document',
      'Secure signing process:',
      'Alternative link:',
    ],
    htmlOnly: [
      'Assinar Documento',
      'Link alternativo:',
      'Sign document',
      'Alternative link:',
    ],
  },
  {
    name: 'internal signature invitation',
    run: (m, locale) =>
      m.get(InternalSignatureInvitationEmailUseCase).execute({
        to: 'a@x.test',
        subject: 's',
        locale,
        data: { ...invitationData, platformLink: 'https://x.test/p' },
      }),
    pt: [
      'Você tem um novo documento para assinar',
      'Para visualizar e assinar o documento, acesse a plataforma',
      'Acessar Plataforma',
      'Como Assinar:',
      'Revise o documento e proceda com a assinatura',
    ],
    en: [
      'You have a new document to sign',
      'Open platform',
      'How to sign:',
      'Review the document and sign it',
    ],
    htmlOnly: ['Acessar Plataforma', 'Open platform'],
  },
  {
    name: 'signature reminder',
    run: (m, locale) =>
      m.get(SignatureReminderEmailUseCase).execute({
        to: 'a@x.test',
        subject: 's',
        locale,
        data: { ...invitationData, signLink: 'https://x.test/sign/t' },
      }),
    pt: [
      'Lembrete: Documento pendente de assinatura',
      'A solicitação foi feita por Bia.',
      'Você receberá um novo lembrete diariamente',
    ],
    en: [
      'Reminder: document awaiting your signature',
      'The request was made by Bia.',
      'a new reminder every day',
    ],
  },
  {
    name: 'signing access code',
    run: (m, locale) =>
      m.get(SigningAccessCodeEmailUseCase).execute({
        to: 'a@x.test',
        subject: 's',
        locale,
        data: { ...people, accessCode: '123456', expiresInMinutes: 15 },
      }),
    pt: [
      'Seu código de acesso para assinatura',
      'Este código é válido por 15 minutos e pode ser usado apenas uma vez.',
      'Próximos passos:',
    ],
    en: [
      'Your access code for signing',
      'This code is valid for 15 minutes and can only be used once.',
      'Next steps:',
    ],
  },
  {
    name: 'download access code',
    run: (m, locale) =>
      m.get(DownloadAccessCodeEmailUseCase).execute({
        to: 'a@x.test',
        subject: 's',
        locale,
        data: { ...people, accessCode: '123456', expiresInMinutes: 10 },
      }),
    pt: [
      'Código de Acesso para Download',
      'Este código expira em 10 minutos.',
      'Não compartilhe este código com ninguém',
    ],
    en: [
      'Download access code',
      'This code expires in 10 minutes.',
      "Don't share this code with anyone",
    ],
  },
  {
    name: 'external signed document ready',
    run: (m, locale) =>
      m.get(ExternalSignedDocumentReadyEmailUseCase).execute({
        to: 'a@x.test',
        subject: 's',
        locale,
        data: { ...people, downloadLink: 'https://x.test/download/t' },
      }),
    pt: [
      'Documento Assinado com Sucesso',
      'foi assinado por todos os signatários.',
      'Baixar Documento Assinado',
      'Este link é pessoal e intransferível. Não o compartilhe.',
    ],
    en: [
      'Document signed successfully',
      'has been signed by all signers.',
      'Download signed document',
      'This link is personal and non-transferable.',
    ],
    htmlOnly: ['Baixar Documento Assinado', 'Download signed document'],
  },
  {
    name: 'internal signed document ready',
    run: (m, locale) =>
      m.get(InternalSignedDocumentReadyEmailUseCase).execute({
        to: 'a@x.test',
        subject: 's',
        locale,
        data: { ...people, platformLink: 'https://x.test/p' },
      }),
    pt: [
      'Documento Assinado com Sucesso',
      'já está disponível para visualização e download na plataforma.',
      'Como Acessar:',
    ],
    en: [
      'Document signed successfully',
      'is now available to view and download on the platform.',
      'How to access it:',
    ],
  },
];

const plain = (html: string) =>
  html
    .replace(/<style[\s\S]*?<\/style>/g, '')
    .replace(/<\/?(strong|b)>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;|&#x27;/g, "'")
    .replace(/\s+/g, ' ');

// The text version uppercases its headings
const expectInText = (text: string, line: string) =>
  expect(text.toLowerCase()).toContain(line.replace(/:$/, '').toLowerCase());

describe('signing emails', () => {
  let module: TestingModule;
  let send: jest.SpyInstance;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
    }).compile();
  });
  afterAll(async () => {
    await module.close();
  });
  beforeEach(() => {
    send = jest
      .spyOn(module.get(SendEmailUseCase), 'execute')
      .mockResolvedValue(undefined as any);
  });

  const render = async (c: Case, locale?: Locale) => {
    await c.run(module, locale);
    const arg = send.mock.calls[0][0] as { html: string; text: string };
    return { html: plain(arg.html), text: arg.text, rawHtml: arg.html };
  };

  describe.each(cases)('$name', (c) => {
    it('keeps the pt-BR wording by default and with pt-BR', async () => {
      for (const locale of [undefined, 'pt-BR' as Locale]) {
        send.mockClear();
        const out = await render(c, locale);
        for (const line of c.pt) {
          expect(out.html).toContain(line);
          if (!c.htmlOnly?.includes(line)) expectInText(out.text, line);
        }
        expect(out.rawHtml).toContain("lang='pt-BR'");
      }
    });

    it('renders English with no Portuguese left', async () => {
      const out = await render(c, 'en');
      for (const line of c.en) {
        expect(out.html).toContain(line);
        if (!c.htmlOnly?.includes(line)) expectInText(out.text, line);
      }
      for (const line of c.pt) {
        expect(out.html).not.toContain(line);
        expect(out.text.toLowerCase()).not.toContain(line.toLowerCase());
      }
      expect(out.rawHtml).toContain("lang='en'");
      expect(out.html).not.toMatch(/Olá|Todos os direitos/);
      expect(out.text).not.toMatch(/Olá|Todos os direitos/);
      expect(out.text).toContain('Hello Ana <Silva>,');
    });

    it('escapes user values in the html', async () => {
      const out = await render(c, 'en');
      expect(out.rawHtml).not.toContain('<Silva>');
      expect(out.rawHtml).toContain('Ana &lt;Silva&gt;');
      // plain text is not HTML: no entities
      expect(out.text).toContain('Ana <Silva>');
      expect(out.text).not.toMatch(/&(amp|lt|gt|quot|#x27);/);
    });
  });
});
