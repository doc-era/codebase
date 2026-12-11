import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../tests/mocks/email.mockModule';
import { BuildTemplatesUseCase } from '../buildTemplates.useCase';

describe('date reminder email template', () => {
  let module: TestingModule;
  let build: BuildTemplatesUseCase;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
    }).compile();
    build = module.get(BuildTemplatesUseCase);
  });
  afterAll(async () => {
    await module.close();
  });

  const data = {
    userName: 'Ana <Silva>',
    documentName: 'Contrato',
    dateLabel: 'Renovação',
    formattedDate: '12 de março de 2026',
    notificationText: 'Este lembrete foi configurado para 1 dia antes da data.',
    documentLink: 'https://app.test/dashboard/o/documents?selected=d',
  };

  const strip = (html: string) =>
    html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');

  it('renders in Portuguese by default, as before', async () => {
    const out = await build.execute({
      templateName: 'date-notification',
      data,
    });
    expect(strip(out.html)).toContain('Olá Ana &lt;Silva&gt;,');
    expect(strip(out.html)).toContain(
      'Este é um lembrete sobre uma data importante relacionada ao documento "Contrato".',
    );
    expect(out.html).toContain('Visualizar Documento');
    expect(out.html).toContain('<strong>Ana &lt;Silva&gt;</strong>');
    expect(out.text).toContain('Olá Ana <Silva>,');
    expect(out.text).toContain('📆 Data: 12 de março de 2026');
    expect(out.text).toContain(
      'Para visualizar o documento, acesse o link abaixo:',
    );
    expect(out.html).toContain(data.documentLink);
  });

  it('renders in English', async () => {
    const out = await build.execute({
      templateName: 'date-notification',
      data: {
        ...data,
        formattedDate: 'March 12, 2026',
        notificationText: 'This reminder was set for 1 day before the date.',
      },
      locale: 'en',
    });
    for (const body of [out.html, out.text]) {
      expect(body).not.toMatch(/Olá|Visualizar|lembrete|Dica|Link alternativo/);
    }
    expect(out.html).toContain('View document');
    expect(out.text).toContain('Hi Ana <Silva>,');
    expect(out.text).toContain('📆 Date: March 12, 2026');
    expect(out.html).toContain(data.documentLink);
  });
});
