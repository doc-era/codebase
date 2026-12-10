import { promises as fs } from 'fs';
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
