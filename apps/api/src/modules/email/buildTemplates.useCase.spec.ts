import { promises as fs } from 'fs';
import { BuildHtmlTemplateUseCase } from './buildHtmlTemplate.useCase';
import { BuildTextTemplateUseCase } from './buildTextTemplate.useCase';
import { BuildTemplatesUseCase } from './buildTemplates.useCase';

describe('BuildTemplatesUseCase', () => {
  const useCase = new BuildTemplatesUseCase(
    new BuildHtmlTemplateUseCase(),
    new BuildTextTemplateUseCase(),
  );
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
});
