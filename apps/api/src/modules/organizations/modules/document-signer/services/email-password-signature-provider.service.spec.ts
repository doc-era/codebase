import { SignatureAuthMethod } from '../../../../../database/models/signature.model';
import { EmailPasswordSignatureProvider } from './email-password-signature-provider.service';

describe('EmailPasswordSignatureProvider', () => {
  const provider = new EmailPasswordSignatureProvider();
  const signature = {
    name: 'Maria Silva',
    email: 'maria@example.com',
    // 02:15 UTC is still the previous day in São Paulo.
    signedAt: new Date('2026-03-10T02:15:09Z'),
    authenticationMethod: SignatureAuthMethod.CERTIFICATE,
  };

  it('renders the stamp lines with the date in São Paulo time', () => {
    expect(provider.renderSignatureInfo(signature)).toEqual([
      'Assinado por: Maria Silva (maria@example.com)',
      'Data/Hora: 09/03/2026, 23:15:09',
      'Autenticação: Certificado Digital',
    ]);
  });

  it.each([
    [SignatureAuthMethod.EMAIL_PASSWORD, 'Email e Senha'],
    [SignatureAuthMethod.CERTIFICATE, 'Certificado Digital'],
    [SignatureAuthMethod.EXTERNAL_EMAIL_CODE, 'Código por Email'],
    [SignatureAuthMethod.PORTAL_SESSION, 'Sessão do portal do cliente'],
    ['something-else' as SignatureAuthMethod, 'Desconhecido'],
  ])('labels %s as "%s"', (method, label) => {
    expect(provider.getAuthMethodLabel(method)).toBe(label);
  });

  it('stores the metadata with an ISO date and any additional info', () => {
    expect(
      provider.getSignatureMetadata({
        ...signature,
        additionalInfo: { cpf: '12345678901' },
      }),
    ).toEqual({
      name: 'Maria Silva',
      email: 'maria@example.com',
      signedAt: '2026-03-10T02:15:09.000Z',
      authenticationMethod: SignatureAuthMethod.CERTIFICATE,
      cpf: '12345678901',
    });
  });
});
