import { TestingModule } from '@nestjs/testing';
import { createTestModuleBuilder } from '../../../../tests/utils/createTestModule';
import { MockEmailModule } from '../../../../tests/mocks/email.mockModule';
import { SendEmailUseCase } from '../sendEmail.useCase';
import { PortalInvitationEmailUseCase } from './portalInvitation.useCase';

describe('PortalInvitationEmailUseCase', () => {
  let module: TestingModule;

  beforeAll(async () => {
    module = await createTestModuleBuilder({
      imports: [MockEmailModule],
    }).compile();
  });

  afterAll(async () => {
    await module.close();
  });

  it('renders the activation link in html and text', async () => {
    const send = jest
      .spyOn(module.get(SendEmailUseCase), 'execute')
      .mockResolvedValue(undefined as any);
    const link = 'https://acme.portal.docera.test/ativar?token=abc123';

    await module.get(PortalInvitationEmailUseCase).execute({
      to: 'cliente@example.com',
      subject: 'Acme convidou você para o portal do cliente',
      data: {
        organizationName: 'Acme',
        customerName: 'Cliente Ltda',
        activationLink: link,
      },
    });

    const arg = send.mock.calls[0][0] as any;
    expect(arg.to).toBe('cliente@example.com');
    expect(arg.html).toContain(link);
    expect(arg.html).toContain('Acme');
    expect(arg.text).toContain(link);
    expect(arg.text).toContain('Cliente Ltda');
  });
});
