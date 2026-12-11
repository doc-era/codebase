import {
  buildP12,
  createCa,
  issueCertificate,
} from '../../../../../../tests/fixtures/signing';
import { CertificateType } from '../../../../../database/models/user-certificate.model';
import { CertificateValidationService } from './certificate-validation.service';

/**
 * Runs when a user uploads an A1 certificate: what it extracts is stored and
 * shown to the user, and `isExpired` decides whether the certificate can sign.
 */
describe('CertificateValidationService', () => {
  const service = new CertificateValidationService();
  const password = 'senha-do-certificado';
  const icpCa = createCa('AC SOLUTI Multipla v5 ICP-Brasil');
  const DAY = 24 * 60 * 60 * 1000;

  const validate = (
    leafOptions: Partial<Parameters<typeof issueCertificate>[0]>,
    ca = icpCa,
  ) => {
    const leaf = issueCertificate({
      commonName: 'FULANO DE TAL:12345678901',
      issuer: ca,
      ...leafOptions,
    });
    return {
      leaf,
      result: service.validateCertificate(
        buildP12(leaf, password, [ca]).toString('base64'),
        password,
      ),
    };
  };

  it('extracts subject, issuer, validity and serial from a valid e-CPF', () => {
    const { leaf, result } = validate({ organization: 'ICP-Brasil' });

    expect(result.isValid).toBe(true);
    expect(result.certificateInfo).toEqual({
      subjectName: 'C=BR, O=ICP-Brasil, CN=FULANO DE TAL:12345678901',
      issuerName: 'C=BR, O=ICP-Brasil, CN=AC SOLUTI Multipla v5 ICP-Brasil',
      validFrom: leaf.cert.validity.notBefore,
      validUntil: leaf.cert.validity.notAfter,
      isExpired: false,
      serialNumber: leaf.cert.serialNumber,
      certificateType: CertificateType.A1,
      metadata: {
        cpf: '12345678901',
        documentType: 'e-CPF',
        organization: 'ICP-Brasil',
        isICPBrasil: true,
      },
    });
  });

  it('reads the CNPJ of an e-CNPJ without also reporting a CPF', () => {
    const { result } = validate({
      commonName: 'EMPRESA EXEMPLO LTDA:12345678000199',
    });

    expect(result.certificateInfo!.metadata).toMatchObject({
      cnpj: '12345678000199',
      documentType: 'e-CNPJ',
    });
    expect(result.certificateInfo!.metadata.cpf).toBeUndefined();
  });

  it.each([
    [
      'expired',
      {
        notBefore: new Date(Date.now() - 400 * DAY),
        notAfter: new Date(Date.now() - DAY),
      },
    ],
    [
      'not yet valid',
      {
        notBefore: new Date(Date.now() + DAY),
        notAfter: new Date(Date.now() + 400 * DAY),
      },
    ],
  ])('flags an %s certificate', (_case, dates) => {
    const { result } = validate(dates);

    expect(result.isValid).toBe(true); // still a readable certificate…
    expect(result.certificateInfo!.isExpired).toBe(true); // …but cannot sign
  });

  it('classifies a non-repudiation certificate as A3', () => {
    const { result } = validate({ nonRepudiation: true });

    expect(result.certificateInfo!.certificateType).toBe(CertificateType.A3);
  });

  it('classifies a certificate outside ICP-Brasil as UNKNOWN', () => {
    const { result } = validate(
      {},
      createCa('Minha AC Privada', 'Empresa Privada'),
    );

    expect(result.certificateInfo!.metadata.isICPBrasil).toBeUndefined();
    expect(result.certificateInfo!.certificateType).toBe(
      CertificateType.UNKNOWN,
    );
  });

  it('reports a wrong password by code', () => {
    const leaf = issueCertificate({ commonName: 'X', issuer: icpCa });

    expect(
      service.validateCertificate(
        buildP12(leaf, password, [icpCa]).toString('base64'),
        'senha-errada',
      ),
    ).toEqual({
      isValid: false,
      errorCode: 'errors.certificates.wrongPassword',
    });
  });

  it('rejects a file that is not a P12 without throwing', () => {
    const result = service.validateCertificate(
      Buffer.from('isto não é um certificado').toString('base64'),
      password,
    );

    expect(result.isValid).toBe(false);
    expect(result.errorCode).toEqual(
      expect.stringContaining('errors.certificates.'),
    );
  });

  it('reads the certificate that matches the private key when the P12 lists the CA first', () => {
    const leaf = issueCertificate({
      commonName: 'FULANO DE TAL:12345678901',
      issuer: icpCa,
    });

    const result = service.validateCertificate(
      buildP12(leaf, password, [], [icpCa.cert, leaf.cert]).toString('base64'),
      password,
    );

    expect(result.isValid).toBe(true);
    expect(result.certificateInfo).toMatchObject({
      serialNumber: leaf.cert.serialNumber,
      issuerName: expect.stringContaining('AC SOLUTI Multipla v5 ICP-Brasil'),
    });
    expect(result.certificateInfo!.subjectName).toContain(
      'FULANO DE TAL:12345678901',
    );
  });

  it('rejects a P12 that contains only a private key', () => {
    const leaf = issueCertificate({ commonName: 'X', issuer: icpCa });

    expect(
      service.validateCertificate(
        buildP12(leaf, password, [], []).toString('base64'),
        password,
      ),
    ).toEqual({
      isValid: false,
      errorCode: 'errors.certificates.noneInFile',
    });
  });
});
