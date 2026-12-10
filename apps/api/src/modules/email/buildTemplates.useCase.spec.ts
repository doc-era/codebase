import { promises as fs } from 'fs';
import * as path from 'path';
import { I18N_MESSAGES, I18nService } from '../../shared/i18n/i18n.service';
import { compiledTemplate } from './template-cache';
import { BuildHtmlTemplateUseCase } from './buildHtmlTemplate.useCase';
import { BuildTextTemplateUseCase } from './buildTextTemplate.useCase';
import { BuildTemplatesUseCase } from './buildTemplates.useCase';
import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../tests/utils/createTestModule';

describe('BuildTemplatesUseCase', () => {
  let module: TestingModule;
  let useCase: BuildTemplatesUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      providers: [
        BuildTemplatesUseCase,
        BuildHtmlTemplateUseCase,
        BuildTextTemplateUseCase,
      ],
    }).compile();
    useCase = module.get(BuildTemplatesUseCase);
  });

  afterAll(() => module.close());

  const data = {
    userName: 'Ana',
    documentName: 'Contrato',
    dateLabel: 'Vencimento',
    formattedDate: '01 de janeiro de 2027',
    notificationText: 'Lembrete',
    documentLink: 'https://example.com/doc',
  };

  it('renders the html and text templates with the data', async () => {
    const { html, text } = await useCase.execute({
      templateName: 'date-notification',
      data,
    });

    expect(html).toContain('Contrato');
    expect(html).toContain(String(new Date().getFullYear()));
    expect(text).toContain('Contrato');
  });

  it('reads each template file only once', async () => {
    const readFile = jest.spyOn(fs, 'readFile');

    await useCase.execute({ templateName: 'date-notification', data });
    await useCase.execute({
      templateName: 'date-notification',
      data: { ...data, documentName: 'Outro' },
    });

    // Already compiled by the previous test
    expect(readFile).not.toHaveBeenCalled();
    readFile.mockRestore();
  });

  it('fails for an unknown template', async () => {
    await expect(
      useCase.execute({ templateName: 'does-not-exist', data }),
    ).rejects.toThrow();
  });

  describe('locale', () => {
    const signatureData = {
      signerName: 'Ana',
      requesterName: 'Bia',
      documentName: 'Contrato',
      organizationName: 'Org',
      signLink: 'https://example.com/sign',
    };
    const year = String(new Date().getFullYear());

    it('renders the base layout in Portuguese by default', async () => {
      const { html } = await useCase.execute({
        templateName: 'signature-invitation',
        data: signatureData,
      });

      expect(html).toContain("<html lang='pt-BR'>");
      expect(html).toContain('Este é um email automático');
      expect(html).toContain(
        `© ${year} Doc Era. Todos os direitos reservados.`,
      );
    });

    it('renders the base layout in English for locale en', async () => {
      const { html } = await useCase.execute({
        templateName: 'signature-invitation',
        data: signatureData,
        locale: 'en',
      });

      expect(html).toContain("<html lang='en'>");
      expect(html).toContain('This is an automated email');
      expect(html).toContain(`© ${year} Doc Era. All rights reserved.`);
      expect(html).not.toContain('Este é um email automático');
    });

    it('does not leak the locale between consecutive renders', async () => {
      await useCase.execute({
        templateName: 'signature-invitation',
        data: signatureData,
        locale: 'en',
      });
      const { html } = await useCase.execute({
        templateName: 'signature-invitation',
        data: signatureData,
      });

      expect(html).toContain('Este é um email automático');
    });
  });
});

describe('{{t}} helper in content templates', () => {
  const fixtureName = '__t-fixture__';
  const fixtureDir = path.join(__dirname, 'templates', fixtureName);
  const catalogs: Record<string, any> = {
    'pt-BR': { fixture: { hello: 'Olá, {name}!' } },
    en: { fixture: { hello: 'Hello, {name}!' } },
  };
  let module: TestingModule;
  let useCase: BuildTemplatesUseCase;
  let i18n: I18nService;

  beforeAll(async () => {
    await fs.mkdir(fixtureDir, { recursive: true });
    await fs.writeFile(
      path.join(fixtureDir, 'html.hbs'),
      '<p>{{t "fixture.hello" name=userName}}</p>',
    );
    await fs.writeFile(
      path.join(fixtureDir, 'text.txt'),
      '{{t "fixture.hello" name=userName}}',
    );
    module = await createTestModuleBuilder({
      providers: [
        BuildTemplatesUseCase,
        BuildHtmlTemplateUseCase,
        BuildTextTemplateUseCase,
      ],
    })
      .overrideProvider(I18N_MESSAGES)
      .useValue((locale: string) => catalogs[locale])
      .compile();
    useCase = module.get(BuildTemplatesUseCase);
    i18n = module.get(I18nService);
  });

  afterAll(async () => {
    await module.close();
    await fs.rm(fixtureDir, { recursive: true, force: true });
  });

  it('translates inside the per-email html and text templates', async () => {
    const en = await useCase.execute({
      templateName: fixtureName,
      data: { userName: 'Ana' },
      locale: 'en',
    });
    expect(en.html).toContain('<p>Hello, Ana!</p>');
    expect(en.text).toBe('Hello, Ana!');

    const pt = await useCase.execute({
      templateName: fixtureName,
      data: { userName: 'Ana' },
    });
    expect(pt.html).toContain('<p>Olá, Ana!</p>');
  });

  it('does not let data override the reserved keys', async () => {
    const { html } = await useCase.execute({
      templateName: fixtureName,
      data: { userName: 'Ana', __locale: 'pt-BR', __i18n: undefined },
      locale: 'en',
    });
    expect(html).toContain('<p>Hello, Ana!</p>');
  });

  it('escapes html in params', async () => {
    const { html } = await useCase.execute({
      templateName: fixtureName,
      data: { userName: '<b>x</b>' },
      locale: 'en',
    });
    expect(html).toContain('Hello, &lt;b&gt;x&lt;/b&gt;!');
    expect(html).not.toContain('<b>x</b>');
  });

  it('returns the key when no translator is in the render data', async () => {
    const template = await compiledTemplate(path.join(fixtureDir, 'html.hbs'));
    expect(template({ userName: 'Ana' })).toBe('<p>fixture.hello</p>');
    expect(template({ userName: 'Ana', __locale: 'en', __i18n: i18n })).toBe(
      '<p>Hello, Ana!</p>',
    );
  });
});
