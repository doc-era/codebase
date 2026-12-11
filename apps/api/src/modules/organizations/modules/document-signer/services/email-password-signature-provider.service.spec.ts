import { SignatureAuthMethod } from '../../../../../database/models/signature.model';
import { stubI18n } from '../../../../../../tests/fixtures/signing';
import { EmailPasswordSignatureProvider } from './email-password-signature-provider.service';

describe('EmailPasswordSignatureProvider', () => {
  const provider = new EmailPasswordSignatureProvider(stubI18n());
  const signature = {
    name: 'Maria Silva',
    email: 'maria@example.com',
    // 02:15 UTC is still the previous day in São Paulo.
    signedAt: new Date('2026-03-10T02:15:09Z'),
    authenticationMethod: SignatureAuthMethod.CERTIFICATE,
  };

  it('renders the stamp lines with the date in São Paulo time', () => {
    expect(
      provider.renderSignatureInfo(signature, {
        locale: 'pt-BR',
        timeZone: 'America/Sao_Paulo',
      }),
    ).toEqual([
      'Assinado por: Maria Silva (maria@example.com)',
      'Data/Hora: 09/03/2026, 23:15:09',
      'Autenticação: Certificado Digital',
    ]);
  });

  it('renders the stamp lines in English with the organization time zone', () => {
    expect(
      provider.renderSignatureInfo(signature, {
        locale: 'en',
        timeZone: 'America/New_York',
      }),
    ).toEqual([
      'Signed by: Maria Silva (maria@example.com)',
      expect.stringMatching(/^Date\/Time: 03\/09\/2026, 10:15:09\sPM$/),
      'Authentication: Digital certificate',
    ]);
  });

  it.each([
    [SignatureAuthMethod.EMAIL_PASSWORD, 'Email and password'],
    [SignatureAuthMethod.CERTIFICATE, 'Digital certificate'],
    [SignatureAuthMethod.EXTERNAL_EMAIL_CODE, 'Email code'],
    [SignatureAuthMethod.PORTAL_SESSION, 'Client portal session'],
    ['something-else' as SignatureAuthMethod, 'Unknown'],
  ])('labels %s in English as "%s"', (method, label) => {
    expect(provider.getAuthMethodLabel(method, 'en')).toBe(label);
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
