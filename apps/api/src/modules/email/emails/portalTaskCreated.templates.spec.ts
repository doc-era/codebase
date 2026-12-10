import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../tests/mocks/email.mockModule';
import { BuildTemplatesUseCase } from '../buildTemplates.useCase';

describe('portal task created email template', () => {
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

  it('renders title, description, due date and link', async () => {
    const out = await build.execute({
      templateName: 'portal-task-created',
      data: {
        organizationName: 'Contabil X',
        customerName: 'Maria',
        title: 'Enviar extrato',
        description: 'Do mês passado',
        dueDate: '31/12/2999',
        portalLink: 'https://x.portal.test/tarefas',
      },
    });
    for (const body of [out.html, out.text]) {
      expect(body).toContain('Enviar extrato');
      expect(body).toContain('Do mês passado');
      expect(body).toContain('31/12/2999');
      expect(body).toContain('https://x.portal.test/tarefas');
    }
  });

  it('omits the description block when there is none', async () => {
    const out = await build.execute({
      templateName: 'portal-task-created',
      data: {
        organizationName: 'Contabil X',
        customerName: 'Maria',
        title: 'Enviar extrato',
        description: null,
        dueDate: '31/12/2999',
        portalLink: 'https://x.portal.test/tarefas',
      },
    });
    expect(out.text).not.toContain('null');
  });
});
