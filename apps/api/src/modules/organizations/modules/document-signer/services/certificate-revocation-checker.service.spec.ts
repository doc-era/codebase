import {
  buildCrl,
  buildOcspResponse,
  buildP12,
  createCa,
  createSigner,
  networkError,
  parseOcspRequest,
  stubConfig,
  stubHttp,
} from '../../../../../../tests/fixtures/signing';
import { CertificateRevocationCheckerService } from './certificate-revocation-checker.service';
import { CrlCacheService } from './crl-cache.service';
import { CrlValidatorService } from './crl-validator.service';
import { OcspValidatorService } from './ocsp-validator.service';

/**
 * OCSP → CRL fallback with the real validators; only HTTP is stubbed.
 * This decides whether a signature with a revoked certificate is blocked.
 */
describe('CertificateRevocationCheckerService', () => {
  const OCSP_URL = 'http://ocsp.ac-teste.example';
  const CRL_URL = 'http://crl.ac-teste.example/ac.crl';
  const signer = createSigner({ ocspUrl: OCSP_URL, crlUrl: CRL_URL });
  const serial = signer.leaf.cert.serialNumber;

  const enabled = {
    ENABLE_REVOCATION_CHECK: 'true',
    ENABLE_OCSP_CHECK: 'true',
    ENABLE_CRL_CHECK: 'true',
    BLOCK_ON_REVOCATION_CHECK_FAILURE: 'true',
    CRL_CACHE_ENABLED: 'false',
    REVOCATION_CHECK_MAX_RETRIES: 1,
  };

  const build = (
    config: Record<string, unknown>,
    handlers: Parameters<typeof stubHttp>[0] = {},
  ) => {
    const http = stubHttp(handlers);
    const configService = stubConfig(config);
    const service = new CertificateRevocationCheckerService(
      configService,
      new OcspValidatorService(configService, http.service),
      new CrlValidatorService(
        configService,
        http.service,
        new CrlCacheService(configService),
      ),
    );
    // Retries back off for seconds; the delay itself is not under test.
    jest.spyOn(service as any, 'sleep').mockResolvedValue(undefined);
    return { service, http };
  };

  const check = (service: CertificateRevocationCheckerService) =>
    service.checkRevocationStatus(signer.p12, signer.password);

  it('skips every network check when ENABLE_REVOCATION_CHECK is not "true"', async () => {
    const { service, http } = build({
      ...enabled,
      ENABLE_REVOCATION_CHECK: 'false',
    });

    const status = await check(service);

    expect(status).toMatchObject({
      isRevoked: false,
      certificateSerialNumber: serial,
      issuerName: 'AC Teste Doc Era',
    });
    expect(http.get).not.toHaveBeenCalled();
    expect(http.post).not.toHaveBeenCalled();
  });

  /** Answers like a real responder: echoes the request nonce. */
  const ocsp =
    (options: Parameters<typeof buildOcspResponse>[2] = {}) =>
    (_url: string, body: Buffer) =>
      buildOcspResponse(signer.ca, signer.leaf, {
        nonce: parseOcspRequest(body).nonce,
        ...options,
      });

  it('accepts a verified GOOD answer from OCSP without downloading the CRL', async () => {
    const { service, http } = build(enabled, { post: ocsp() });

    const status = await check(service);

    expect(http.get).not.toHaveBeenCalled();
    expect(status).toMatchObject({
      isRevoked: false,
      method: 'ocsp',
      responderUrl: OCSP_URL,
    });
    expect(status.rawData).toBeInstanceOf(Buffer); // OCSP response kept for LTV
  });

  it('reports a certificate revoked via OCSP', async () => {
    const revokedAt = new Date('2026-03-01T10:20:30Z');
    const { service, http } = build(enabled, {
      post: ocsp({ certStatus: 'revoked', revokedAt, revocationReason: 1 }),
    });

    const status = await check(service);

    expect(http.get).not.toHaveBeenCalled();
    expect(status).toMatchObject({
      isRevoked: true,
      method: 'ocsp',
      revocationDate: revokedAt,
      revocationReason: 'keyCompromise',
    });
  });

  it('falls back to the CRL when OCSP does not know the certificate, and finds it revoked', async () => {
    const { service, http } = build(enabled, {
      post: ocsp({ certStatus: 'unknown' }),
      get: () => buildCrl(signer.ca, { revoked: [{ serial }] }),
    });

    const status = await check(service);

    expect(http.post).toHaveBeenCalledWith(
      OCSP_URL,
      expect.anything(),
      expect.anything(),
    );
    expect(http.get).toHaveBeenCalledWith(CRL_URL, expect.anything());
    expect(status).toMatchObject({
      isRevoked: true,
      method: 'crl',
      crlUrl: CRL_URL,
    });
  });

  it('ignores a "good" OCSP answer it cannot verify and uses the CRL', async () => {
    const { service, http } = build(enabled, {
      post: ocsp({ signer: createCa('AC Intrusa') }),
      get: () => buildCrl(signer.ca, { revoked: [{ serial }] }),
    });

    const status = await check(service);

    expect(http.get).toHaveBeenCalledWith(CRL_URL, expect.anything());
    expect(status).toMatchObject({ isRevoked: true, method: 'crl' });
  });

  it('falls back to the CRL when the OCSP responder is unreachable', async () => {
    const { service } = build(enabled, {
      post: (url) => networkError(url),
      get: () => buildCrl(signer.ca),
    });

    const status = await check(service);

    expect(status).toMatchObject({ isRevoked: false, method: 'crl' });
    expect(status.rawData).toBeInstanceOf(Buffer); // CRL kept for LTV
  });

  it('uses only the CRL when OCSP is disabled', async () => {
    const { service, http } = build(
      { ...enabled, ENABLE_OCSP_CHECK: 'false' },
      { get: () => buildCrl(signer.ca) },
    );

    const status = await check(service);

    expect(http.post).not.toHaveBeenCalled();
    expect(status).toMatchObject({ isRevoked: false, method: 'crl' });
  });

  it('retries a failed CRL download before giving up', async () => {
    let calls = 0;
    const { service, http } = build(
      {
        ...enabled,
        ENABLE_OCSP_CHECK: 'false',
        REVOCATION_CHECK_MAX_RETRIES: 2,
      },
      {
        get: (url) => (++calls === 1 ? networkError(url) : buildCrl(signer.ca)),
      },
    );

    const status = await check(service);

    expect(http.get).toHaveBeenCalledTimes(2);
    expect(status.isRevoked).toBe(false);
  });

  describe('when nothing can confirm the status', () => {
    const unreachable = {
      post: (url: string) => networkError(url),
      get: (url: string) => networkError(url),
    };

    it('blocks the signature when BLOCK_ON_REVOCATION_CHECK_FAILURE is "true"', async () => {
      const { service } = build(enabled, unreachable);

      await expect(check(service)).rejects.toThrow(
        'Unable to verify certificate revocation status',
      );
    });

    it('allows the signature when BLOCK_ON_REVOCATION_CHECK_FAILURE is "false"', async () => {
      const { service } = build(
        { ...enabled, BLOCK_ON_REVOCATION_CHECK_FAILURE: 'false' },
        unreachable,
      );

      await expect(check(service)).resolves.toMatchObject({ isRevoked: false });
    });

    it('blocks a certificate without any OCSP or CRL URL when blocking is on', async () => {
      const bare = createSigner();
      const { service, http } = build(enabled);

      await expect(
        service.checkRevocationStatus(bare.p12, bare.password),
      ).rejects.toThrow('No revocation information available');
      expect(http.get).not.toHaveBeenCalled();
    });
  });

  it('checks the signer certificate when the P12 lists the CA first', async () => {
    const { service, http } = build(
      { ...enabled, ENABLE_OCSP_CHECK: 'false' },
      { get: () => buildCrl(signer.ca, { revoked: [{ serial }] }) },
    );

    const status = await service.checkRevocationStatus(
      buildP12(signer.leaf, 'x', [], [signer.ca.cert, signer.leaf.cert]),
      'x',
    );

    // The CA has no CDP: checking it instead would find nothing to download.
    expect(http.get).toHaveBeenCalledWith(CRL_URL, expect.anything());
    expect(status).toMatchObject({
      isRevoked: true,
      certificateSerialNumber: serial,
      issuerName: 'AC Teste Doc Era',
    });
  });

  it('rejects a P12 opened with the wrong password', async () => {
    const { service } = build(enabled);

    await expect(
      service.checkRevocationStatus(signer.p12, 'errada'),
    ).rejects.toThrow(/Invalid password/i);
  });
});
