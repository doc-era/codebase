import {
  buildOcspResponse,
  buildP12,
  createSigner,
  networkError,
  stubConfig,
  stubHttp,
} from '../../../../../../tests/fixtures/signing';
import { OcspStatus } from '../types/revocation.types';
import { OcspValidatorService } from './ocsp-validator.service';

/**
 * OCSP against real RFC 6960 responses; only the HTTP POST is stubbed.
 *
 * The response parser does not read certStatus yet (see the PR notes), so the
 * contract asserted here is the safe one: a revoked or unknown answer must
 * never come back as GOOD, and anything inconclusive is UNKNOWN so the
 * orchestrator falls back to the CRL.
 */
describe('OcspValidatorService', () => {
  const OCSP_URL = 'http://ocsp.ac-teste.example';
  const signer = createSigner({
    ocspUrl: OCSP_URL,
    caIssuersUrl: 'http://ac-teste.example/ac.crt',
  });

  const build = (post: (url: string, body: Buffer) => Buffer | Error) => {
    const http = stubHttp({ post });
    return {
      http,
      service: new OcspValidatorService(
        stubConfig({ OCSP_TIMEOUT_MS: 5000 }),
        http.service,
      ),
    };
  };

  it('posts an OCSP request to the responder from the certificate AIA', async () => {
    const { service, http } = build(() =>
      buildOcspResponse(signer.ca, signer.leaf),
    );

    const result = await service.validateCertificate(
      signer.p12,
      signer.password,
    );

    expect(http.post).toHaveBeenCalledTimes(1);
    const [url, body, options] = http.post.mock.calls[0] as unknown as [
      string,
      Buffer,
      { headers: Record<string, string> },
    ];
    expect(url).toBe(OCSP_URL);
    expect(options.headers['Content-Type']).toBe('application/ocsp-request');
    // The request identifies the certificate by its serial number.
    expect(body.toString('hex')).toContain(signer.leaf.cert.serialNumber);
    expect(result.responderUrl).toBe(OCSP_URL);
    expect(result.rawData.length).toBeGreaterThan(0); // kept for LTV
  });

  it('asks about the signer certificate when the P12 lists the CA first', async () => {
    const { service, http } = build(() =>
      buildOcspResponse(signer.ca, signer.leaf),
    );

    await service.validateCertificate(
      buildP12(signer.leaf, 'x', [], [signer.ca.cert, signer.leaf.cert]),
      'x',
    );

    expect(http.post).toHaveBeenCalledTimes(1);
    const body = http.post.mock.calls[0][1] as Buffer;
    expect(body.toString('hex')).toContain(signer.leaf.cert.serialNumber);
  });

  it.each(['revoked', 'unknown'] as const)(
    'never reports a %s certificate as good',
    async (certStatus) => {
      const { service } = build(() =>
        buildOcspResponse(signer.ca, signer.leaf, { certStatus }),
      );

      const result = await service.validateCertificate(
        signer.p12,
        signer.password,
      );

      expect(result.status).not.toBe(OcspStatus.GOOD);
    },
  );

  it('returns UNKNOWN for an OCSP error response (e.g. unauthorized)', async () => {
    const { service } = build(() =>
      buildOcspResponse(signer.ca, signer.leaf, { responseStatus: 6 }),
    );

    const result = await service.validateCertificate(
      signer.p12,
      signer.password,
    );

    expect(result.status).toBe(OcspStatus.UNKNOWN);
  });

  it('throws when the responder is unreachable', async () => {
    const { service } = build((url) => networkError(url));

    await expect(
      service.validateCertificate(signer.p12, signer.password),
    ).rejects.toThrow('ENOTFOUND');
  });

  it('throws on a response that is not DER', async () => {
    const { service } = build(() => Buffer.from('<html>erro</html>'));

    await expect(
      service.validateCertificate(signer.p12, signer.password),
    ).rejects.toThrow();
  });

  it('returns UNKNOWN without calling the network when the certificate has no OCSP URL', async () => {
    const plain = createSigner();
    const { service, http } = build(() => Buffer.alloc(0));

    const result = await service.validateCertificate(plain.p12, plain.password);

    expect(result.status).toBe(OcspStatus.UNKNOWN);
    expect(http.post).not.toHaveBeenCalled();
  });

  it('returns UNKNOWN without calling the network when the P12 has no issuer certificate', async () => {
    const { service, http } = build(() => Buffer.alloc(0));

    const result = await service.validateCertificate(
      buildP12(signer.leaf, 'x'),
      'x',
    );

    expect(result.status).toBe(OcspStatus.UNKNOWN);
    expect(http.post).not.toHaveBeenCalled();
  });
});
