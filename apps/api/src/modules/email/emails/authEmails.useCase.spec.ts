import { TestingModule } from '@nestjs/testing';
import { Locale } from '@doc-era/i18n';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../tests/mocks/email.mockModule';
import { SendEmailUseCase } from '../sendEmail.useCase';
import { EmailVerificationEmailUseCase } from './emailVerification.useCase';
import { ResetPasswordEmailUseCase } from './resetPassword.useCase';
import { OrganizationInvitationEmailUseCase } from './organizationInvitation.useCase';

const link = 'https://app.test/auth/x?token=abc';

type Case = {
  name: string;
  run: (m: TestingModule, locale?: Locale) => Promise<void>;
  /** Lines in today's pt-BR output (html is compared with tags stripped). */
  pt: string[];
  en: string[];
  htmlOnly?: string[];
  textOnly?: string[];
  ptGreeting: string;
  enGreeting: string;
};

const cases: Case[] = [
  {
    name: 'email verification',
    run: (m, locale) =>
      m.get(EmailVerificationEmailUseCase).execute({
        to: 'a@x.test',
        subject: 's',
        locale,
        data: { firstName: 'Ana <Silva>', confirmationLink: link },
      }),
    ptGreeting: 'Olá, Ana <Silva>!',
    enGreeting: 'Hi, Ana <Silva>!',
    pt: [
      'Bem-vindo ao Sistema de Gestão!',
      'Obrigado por se cadastrar! Para começar a usar o sistema, precisamos confirmar seu endereço de email.',
      'Clique no botão abaixo para ativar sua conta:',
      'Confirmar Email',
      'Se você não criou uma conta, pode ignorar este email com segurança.',
      'Para confirmar o seu cadastro entre no link:',
    ],
    en: [
      'Welcome to Doc Era!',
      'Thanks for signing up!',
      'Click the button below to activate your account:',
      'Confirm email',
      "If you didn't create an account, you can safely ignore this email.",
      'To confirm your sign-up, open the link below:',
    ],
    htmlOnly: [
      'Bem-vindo ao Sistema de Gestão!',
      'Welcome to Doc Era!',
      'Obrigado por se cadastrar! Para começar a usar o sistema, precisamos confirmar seu endereço de email.',
      'Thanks for signing up!',
      'Clique no botão abaixo para ativar sua conta:',
      'Click the button below to activate your account:',
      'Confirmar Email',
      'Confirm email',
      'Se você não criou uma conta, pode ignorar este email com segurança.',
      "If you didn't create an account, you can safely ignore this email.",
    ],
    textOnly: [
      'Para confirmar o seu cadastro entre no link:',
      'To confirm your sign-up, open the link below:',
    ],
  },
  {
    name: 'password reset',
    run: (m, locale) =>
      m.get(ResetPasswordEmailUseCase).execute({
        to: 'a@x.test',
        subject: 's',
        locale,
        data: { firstName: 'Ana <Silva>', resetLink: link },
      }),
    ptGreeting: 'Olá, Ana <Silva>!',
    enGreeting: 'Hi, Ana <Silva>!',
    pt: [
      'Recebemos uma solicitação para redefinir a senha da sua conta.',
      'Redefinir Senha',
      'Este link expira em 24 horas.',
      'Sua senha atual permanecerá inalterada.',
    ],
    en: [
      'We received a request to reset the password for your account.',
      'Reset password',
      'This link expires in 24 hours.',
      'Your current password will stay the same.',
    ],
    htmlOnly: ['Redefinir Senha', 'Reset password'],
  },
  {
    name: 'organization invitation',
    run: (m, locale) =>
      m.get(OrganizationInvitationEmailUseCase).execute({
        to: 'a@x.test',
        subject: 's',
        locale,
        data: {
          organizationName: 'Acme <Contábil>',
          inviterName: 'Ana <Silva>',
          inviteeEmail: 'a@x.test',
          acceptLink: link,
        },
      }),
    ptGreeting: 'Olá,',
    enGreeting: 'Hello,',
    pt: [
      'Você foi convidado!',
      'Ana <Silva> convidou você para se juntar à organização Acme <Contábil> no Doc Era.',
      'Aceitar Convite',
      'Se você não esperava este convite, pode ignorar este email com segurança.',
    ],
    en: [
      "You've been invited!",
      'Ana <Silva> has invited you to join the organization Acme <Contábil> on Doc Era.',
      'Accept invitation',
      "If you weren't expecting this invitation, you can safely ignore this email.",
    ],
    htmlOnly: ['Aceitar Convite', 'Accept invitation'],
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

const squash = (s: string) => s.replace(/\s+/g, ' ');

describe('auth emails', () => {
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
    send.mockClear();
    await c.run(module, locale);
    const arg = send.mock.calls[0][0] as { html: string; text: string };
    return { html: plain(arg.html), text: arg.text, rawHtml: arg.html };
  };

  const expectLines = (
    c: Case,
    out: { html: string; text: string },
    lines: string[],
  ) => {
    for (const line of lines) {
      if (!c.textOnly?.includes(line)) expect(out.html).toContain(line);
      if (!c.htmlOnly?.includes(line)) {
        expect(squash(out.text)).toContain(line);
      }
    }
  };

  describe.each(cases)('$name', (c) => {
    it('keeps the pt-BR wording by default and with pt-BR', async () => {
      for (const locale of [undefined, 'pt-BR' as Locale]) {
        const out = await render(c, locale);
        expectLines(c, out, c.pt);
        expect(out.html).toContain(c.ptGreeting);
        expect(out.text).toContain(c.ptGreeting);
        expect(out.rawHtml).toContain("lang='pt-BR'");
      }
    });

    it('renders English with no Portuguese left', async () => {
      const out = await render(c, 'en');
      expectLines(c, out, c.en);
      expect(out.html).toContain(c.enGreeting);
      expect(out.text).toContain(c.enGreeting);
      for (const line of c.pt) {
        expect(out.html).not.toContain(line);
        expect(out.text).not.toContain(line);
      }
      expect(out.rawHtml).toContain("lang='en'");
      expect(out.html).not.toMatch(
        /Olá|Todos os direitos|Link alternativo|Convite|Senha|Bem-vindo|Gestão|email automático/,
      );
      expect(out.text).not.toMatch(
        /Olá|Todos os direitos|Link alternativo|IMPORTANTE|automático|Você/,
      );
    });

    it('escapes user values in the html and not in the text', async () => {
      const out = await render(c, 'en');
      expect(out.rawHtml).not.toContain('<Silva>');
      expect(out.rawHtml).not.toContain('<Contábil>');
      expect(out.rawHtml).toContain('Ana &lt;Silva&gt;');
      expect(out.text).toContain('Ana <Silva>');
      expect(out.text).not.toMatch(/&(amp|lt|gt|quot|#x27);/);
      // links stay raw
      expect(out.rawHtml).toContain(link);
      expect(out.text).toContain(link);
    });
  });

  it('bolds the first name and the invitation values in the html', async () => {
    const verification = await render(cases[0], 'en');
    expect(verification.rawHtml).toContain(
      '<strong>Ana &lt;Silva&gt;</strong>',
    );
    const invitation = await render(cases[2], 'en');
    expect(invitation.rawHtml).toContain('<strong>Ana &lt;Silva&gt;</strong>');
    expect(invitation.rawHtml).toContain(
      '<strong>Acme &lt;Contábil&gt;</strong>',
    );
  });
});
