import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../tests/mocks/email.mockModule';
import { BuildTemplatesUseCase } from '../buildTemplates.useCase';

describe('portal task reminder email template', () => {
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

  const data = (extra: Record<string, unknown> = {}) => ({
    organizationName: 'Contabil X',
    customerName: 'Maria',
    title: 'Enviar extrato',
    description: 'Do mês passado',
    dueDate: '13/12/2026',
    dueLabel: 'em 3 dias',
    portalLink: 'https://x.portal.test/tarefas',
    ...extra,
  });

  it('renders the title, when it is due, the date and the link', async () => {
    const out = await build.execute({
      templateName: 'portal-task-reminder',
      data: data(),
    });
    for (const body of [out.html, out.text]) {
      expect(body).toContain('Maria');
      expect(body).toContain('Contabil X');
      expect(body).toContain('Enviar extrato');
      expect(body).toContain('vence em 3 dias');
      expect(body).toContain('Do mês passado');
      expect(body).toContain('13/12/2026');
      expect(body).toContain('https://x.portal.test/tarefas');
    }
  });

  it('omits the description block when there is none', async () => {
    const out = await build.execute({
      templateName: 'portal-task-reminder',
      data: data({ description: null }),
    });
    expect(out.text).not.toContain('null');
    expect(out.html).not.toContain('null');
  });
});
