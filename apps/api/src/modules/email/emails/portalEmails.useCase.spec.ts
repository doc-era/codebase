import { TestingModule } from '@nestjs/testing';
import { Locale } from '@doc-era/i18n';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../tests/mocks/email.mockModule';
import { SendEmailUseCase } from '../sendEmail.useCase';
import { PortalInvitationEmailUseCase } from './portalInvitation.useCase';
import { PortalPasswordResetEmailUseCase } from './portalPasswordReset.useCase';
import { PortalDocumentSharedEmailUseCase } from './portalDocumentShared.useCase';
import { PortalDocumentRequestedEmailUseCase } from './portalDocumentRequested.useCase';
import { PortalDocumentRequestRejectedEmailUseCase } from './portalDocumentRequestRejected.useCase';
import { PortalTaskCreatedEmailUseCase } from './portalTaskCreated.useCase';
import { PortalTaskReminderEmailUseCase } from './portalTaskReminder.useCase';

const base = {
  organizationName: 'Acme <Contábil>',
  customerName: 'Ana <Silva>',
  portalLink: 'https://acme.portal.test/x',
};

type Case = {
  name: string;
  run: (m: TestingModule, locale?: Locale) => Promise<void>;
  /** Lines in today's pt-BR output (html is compared with tags stripped). */
  pt: string[];
  en: string[];
  /** Lines that exist only in the html version. */
  htmlOnly?: string[];
  /** Lines that exist only in the text version. */
  textOnly?: string[];
};

const cases: Case[] = [
  {
    name: 'invitation',
    run: (m, locale) =>
      m.get(PortalInvitationEmailUseCase).execute({
        to: 'a@x.test',
        subject: 's',
        locale,
        data: { ...base, activationLink: 'https://acme.portal.test/ativar' },
      }),
    pt: [
      'Seu acesso ao portal do cliente',
      'convidou você para acessar o portal do cliente, onde você acompanha seus documentos e serviços.',
      'Ativar acesso',
      'Este link é válido por 7 dias. Se você não esperava este convite, pode ignorar este email com segurança.',
    ],
    en: [
      'Your access to the client portal',
      'has invited you to the client portal, where you can follow your documents and services.',
      'Activate access',
      'This link is valid for 7 days.',
    ],
    htmlOnly: ['Ativar acesso', 'Activate access'],
  },
  {
    name: 'password reset',
    run: (m, locale) =>
      m.get(PortalPasswordResetEmailUseCase).execute({
        to: 'a@x.test',
        subject: 's',
        locale,
        data: { ...base, resetLink: 'https://acme.portal.test/redefinir' },
      }),
    pt: [
      'Recebemos uma solicitação para redefinir a senha do seu acesso ao portal de',
      'Redefinir senha',
      'Este link é válido por 1 hora. Se você não fez esta solicitação, ignore este email com segurança: sua senha atual permanecerá inalterada.',
    ],
    en: [
      'We received a request to reset the password for your access to the',
      'Reset password',
      'This link is valid for 1 hour.',
    ],
    htmlOnly: ['Redefinir senha', 'Reset password'],
  },
  {
    name: 'document shared',
    run: (m, locale) =>
      m.get(PortalDocumentSharedEmailUseCase).execute({
        to: 'a@x.test',
        subject: 's',
        locale,
        data: base,
      }),
    pt: [
      'Novo documento disponível no portal',
      'disponibilizou um novo documento para você no portal do cliente.',
      'Para visualizar, acesse o link abaixo:',
    ],
    en: [
      'New document available on the portal',
      'has shared a new document with you on the client portal.',
      'To view it, open the link below:',
    ],
    textOnly: [
      'Para visualizar, acesse o link abaixo:',
      'To view it, open the link below:',
    ],
  },
  {
    name: 'document requested',
    run: (m, locale) =>
      m.get(PortalDocumentRequestedEmailUseCase).execute({
        to: 'a@x.test',
        subject: 's',
        locale,
        data: {
          ...base,
          title: 'Extrato',
          description: 'Do mês',
          dueDate: '01/03/2026',
        },
      }),
    pt: [
      'Novo documento solicitado',
      'solicitou um documento para você pelo portal do cliente: Extrato.',
      'Prazo: 01/03/2026',
      'Para enviar, acesse o link abaixo:',
    ],
    en: [
      'New document requested',
      'has requested a document from you through the client portal: Extrato.',
      'Due date: 01/03/2026',
      'To upload it, open the link below:',
    ],
    textOnly: [
      'Para enviar, acesse o link abaixo:',
      'To upload it, open the link below:',
    ],
  },
  {
    name: 'document request rejected',
    run: (m, locale) =>
      m.get(PortalDocumentRequestRejectedEmailUseCase).execute({
        to: 'a@x.test',
        subject: 's',
        locale,
        data: { ...base, title: 'Extrato', reason: 'Ilegível' },
      }),
    pt: [
      'Envie o documento novamente',
      'não aceitou o documento enviado para a solicitação',
      'Motivo: Ilegível',
      'Enviar novamente',
    ],
    en: [
      'Please upload the document again',
      'could not accept the document you submitted for the request',
      'Reason: Ilegível',
      'Upload again',
    ],
    htmlOnly: ['Enviar novamente', 'Upload again'],
  },
  {
    name: 'task created',
    run: (m, locale) =>
      m.get(PortalTaskCreatedEmailUseCase).execute({
        to: 'a@x.test',
        subject: 's',
        locale,
        data: {
          ...base,
          title: 'Extrato',
          description: 'Do mês',
          dueDate: '01/03/2026',
        },
      }),
    pt: [
      'Nova tarefa',
      'criou uma tarefa para você no portal do cliente: Extrato.',
      'Prazo: 01/03/2026',
      'Para ver a tarefa, acesse o link abaixo:',
    ],
    en: [
      'New task',
      'has created a task for you on the client portal: Extrato.',
      'Due date: 01/03/2026',
      'To view the task, open the link below:',
    ],
    textOnly: [
      'Para ver a tarefa, acesse o link abaixo:',
      'To view the task, open the link below:',
    ],
  },
  {
    name: 'task reminder',
    run: (m, locale) =>
      m.get(PortalTaskReminderEmailUseCase).execute({
        to: 'a@x.test',
        subject: 's',
        locale,
        data: {
          ...base,
          title: 'Extrato',
          description: null,
          dueDate: '01/03/2026',
          dueLabel: locale === 'en' ? 'in 3 days' : 'em 3 dias',
        },
      }),
    pt: ['Lembrete de tarefa', 'vence em 3 dias.', 'Prazo: 01/03/2026'],
    en: ['Task reminder', 'is due in 3 days.', 'Due date: 01/03/2026'],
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

describe('portal emails', () => {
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
          if (!c.textOnly?.includes(line)) expect(out.html).toContain(line);
          if (!c.htmlOnly?.includes(line)) {
            expect(out.text.replace(/\s+/g, ' ')).toContain(line);
          }
        }
        expect(out.html).toContain('Olá, Ana <Silva>!');
        expect(out.rawHtml).toContain("lang='pt-BR'");
      }
    });

    it('renders English with no Portuguese left', async () => {
      const out = await render(c, 'en');
      for (const line of c.en) {
        if (!c.textOnly?.includes(line)) expect(out.html).toContain(line);
        if (!c.htmlOnly?.includes(line)) {
          expect(out.text.replace(/\s+/g, ' ')).toContain(line);
        }
      }
      expect(out.html).toContain('Hello, Ana <Silva>!');
      expect(out.text).toContain('Hello, Ana <Silva>!');
      for (const line of c.pt) {
        expect(out.html).not.toContain(line);
        expect(out.text).not.toContain(line);
      }
      expect(out.rawHtml).toContain("lang='en'");
      expect(out.html).not.toMatch(
        /Olá|Todos os direitos|Link alternativo|Prazo/,
      );
      expect(out.text).not.toMatch(/Olá|Todos os direitos|Prazo/);
    });

    it('escapes user values in the html and not in the text', async () => {
      const out = await render(c, 'en');
      expect(out.rawHtml).not.toContain('<Silva>');
      expect(out.rawHtml).not.toContain('<Contábil>');
      expect(out.rawHtml).toContain('Ana &lt;Silva&gt;');
      expect(out.text).toContain('Acme <Contábil>');
      expect(out.text).not.toMatch(/&(amp|lt|gt|quot|#x27);/);
    });
  });

  it('bolds the organization and title in the html, not the due label', async () => {
    const reminder = cases.find((c) => c.name === 'task reminder')!;
    const out = await render(reminder, 'en');
    expect(out.rawHtml).toContain('<strong>Extrato</strong>');
    expect(out.rawHtml).toContain('<strong>Acme &lt;Contábil&gt;</strong>');
    expect(out.rawHtml).not.toContain('<strong>in 3 days</strong>');
  });
});
