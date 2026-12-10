import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../tests/mocks/email.mockModule';
import { SendEmailUseCase } from '../sendEmail.useCase';
import { PortalDocumentSharedEmailUseCase } from './portalDocumentShared.useCase';

describe('PortalDocumentSharedEmailUseCase', () => {
  let module: TestingModule;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
    }).compile();
  });

  afterAll(async () => {
    await module.close();
  });

  it('renders the portal link in html and text', async () => {
    const send = jest
      .spyOn(module.get(SendEmailUseCase), 'execute')
      .mockResolvedValue(undefined as any);
    const link = 'https://acme.portal.docera.test/documentos';

    await module.get(PortalDocumentSharedEmailUseCase).execute({
      to: 'cliente@example.com',
      subject: 'Novo documento disponível no portal',
      data: {
        organizationName: 'Acme',
        customerName: 'Cliente Ltda',
        portalLink: link,
      },
    });

    const arg = send.mock.calls[0][0] as any;
    expect(arg.html).toContain(link);
    expect(arg.html).toContain('Acme');
    expect(arg.text).toContain(link);
    expect(arg.text).toContain('Cliente Ltda');
  });
});
