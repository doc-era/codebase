import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../tests/mocks/email.mockModule';
import { BuildTemplatesUseCase } from '../buildTemplates.useCase';

describe('portal document request email templates', () => {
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

  it('renders the request email with title, deadline and link', async () => {
    const out = await build.execute({
      templateName: 'portal-document-requested',
      data: {
        organizationName: 'Contabil X',
        customerName: 'Maria',
        title: 'Contrato social',
        description: 'Envie em PDF',
        dueDate: '31/12/2999',
        portalLink: 'https://x.portal.test/solicitacoes',
      },
    });
    for (const body of [out.html, out.text]) {
      expect(body).toContain('Contrato social');
      expect(body).toContain('31/12/2999');
      expect(body).toContain('https://x.portal.test/solicitacoes');
    }
  });

  it('renders the rejection email with the reason', async () => {
    const out = await build.execute({
      templateName: 'portal-document-request-rejected',
      data: {
        organizationName: 'Contabil X',
        customerName: 'Maria',
        title: 'Contrato social',
        reason: 'Documento ilegível',
        portalLink: 'https://x.portal.test/solicitacoes',
      },
    });
    for (const body of [out.html, out.text]) {
      expect(body).toContain('Documento ilegível');
      expect(body).toContain('https://x.portal.test/solicitacoes');
    }
  });
});
